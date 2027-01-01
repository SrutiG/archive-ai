import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import OutfitsPage from '../pages/OutfitsPage';
import { forgetGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
const currentUser = vi.hoisted(() => ({ id: 'user-1', canGrade: false }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser }) }));

const OUTFIT = { items: ['Silk Blouse', 'Wool Trousers'], justification: 'Sharp and simple.', stylingSuggestions: ['Tuck in the blouse.'], worn: [{ itemId: '1', how: 'back to front' }], hairTip: 'Pin one side back.' };
const GENERATED = { outfits: [OUTFIT], clicksUsed: 1, maxClicks: 10 };

const baseReplies = (): Parameters<typeof stubServer>[0] => ({
  'GET /api/items': {
    body: [
      wardrobeItem('1', 'Silk Blouse', 'Tops'),
      wardrobeItem('2', 'Wool Trousers', 'Bottoms'),
      wardrobeItem('3', 'Suede Loafers', 'Shoes'),
    ],
  },
  'GET /api/user/profile': { body: {} },
  'GET /api/outfits/saved': { body: [] },
  'GET /api/outfits/feedback': { body: [] },
  'GET /api/outfits/status': { body: { clicksUsed: 0, maxClicks: 10, remaining: 10 } },
  'POST /api/outfits/generate': { body: GENERATED },
  'POST /api/outfits/save': { body: { id: 'saved1' } },
  'POST /api/outfits/feedback': { body: { id: 'f1' } },
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <OutfitsPage apiUrl="http://api.test" />
    </MemoryRouter>,
    { wrapper: ServerData }
  );
const openSaved = async () => userEvent.click(await screen.findByRole('link', { name: /^Saved/ }));
/** Opens a question that is closed to one line. */
const ask = async (question: RegExp) => userEvent.click(await screen.findByRole('button', { name: question }));
const changePlan = async () => userEvent.click(await screen.findByRole('button', { name: 'Change the plan' }));
const generate = async () => userEvent.click(await screen.findByRole('button', { name: 'Make 5 outfits' }));

const lastRequest = (fetchMock: ReturnType<typeof stubServer>) => {
  const call = fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/outfits/generate')).pop();
  return JSON.parse(String(call?.[1]?.body));
};

const requestedPrompt = (fetchMock: ReturnType<typeof stubServer>): unknown => {
  return lastRequest(fetchMock).prompt;
};

beforeEach(() => {
  localStorage.clear();
  // jsdom has no layout, so it cannot scroll
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe('OutfitsPage', () => {
  it('keeps generated outfits after leaving the page', async () => {
    stubServer(baseReplies());
    const page = renderPage();
    await generate();
    await screen.findByText('Sharp and simple.');

    page.unmount();
    renderPage();

    await screen.findByText('Sharp and simple.');
  });

  describe('an idea that needs drawn steps', () => {
    const how = 'as a strapless top.';
    const stylingSuggestions = ['Silk Blouse: as a strapless top. Keep your arms out of the sleeves.', 'Roll up the hems.'];
    const showWith = async (guide: string) => {
      const outfit = { ...OUTFIT, stylingSuggestions, worn: [{ itemId: '1', how, guide }] };
      const saved = { ...outfit, id: 's1', itemIds: ['1'], itemTitles: ['Silk Blouse'], createdAt: '2026-01-01T00:00:00Z' };
      stubServer({ ...baseReplies(), 'POST /api/outfits/generate': { body: { ...GENERATED, outfits: [outfit] } }, 'GET /api/outfits/saved': { body: [saved] } });
      renderPage();
    };
    const openAndCloseGuide = async () => {
      // One link, under the suggestion about the shirt
      const link = await screen.findByRole('button', { name: /See how to do it/ });
      expect(link.closest('li')?.textContent).toContain('Silk Blouse');
      await userEvent.click(link);
      const guide = within(screen.getByRole('dialog', { name: 'Shirt as a strapless top' }));
      guide.getByRole('heading', { name: '1. Wrap it around you' });
      guide.getByRole('heading', { name: 'If the sleeves do not reach' });
      expect(guide.getAllByRole('img')).toHaveLength(6);
      await userEvent.click(guide.getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog', { name: 'Shirt as a strapless top' })).toBeNull();
    };

    it('has a guide in a new outfit', async () => {
      await showWith('strapless-shirt');
      await generate();
      await openAndCloseGuide();
    });

    it('has a guide in a saved outfit, which stays open behind it', async () => {
      await showWith('strapless-shirt');
      await openSaved();
      await userEvent.click(within(await screen.findByRole('article')).getByRole('button'));
      await openAndCloseGuide();
      screen.getByRole('dialog', { name: 'Saved outfit' });
    });

    it('has no link to a guide that this version of the page does not know', async () => {
      await showWith('from-a-newer-server');
      await generate();
      await screen.findByText('Roll up the hems.');
      expect(screen.queryByRole('button', { name: /See how to do it/ })).toBeNull();
    });
  });

  it('says when the clothes are not warm enough for the weather, also after clearing is undone', async () => {
    const warning = 'These may not keep you warm in this weather.';
    stubServer({ ...baseReplies(), 'POST /api/outfits/generate': { body: { ...GENERATED, warning } } });
    renderPage();
    await generate();
    await screen.findByText(warning);

    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.queryByText(warning)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Undo/ }));
    await screen.findByText(warning);
  });

  it('shows outfits that finished while the user was on another page', async () => {
    let finish: (response: Response) => void = () => {};
    const replies = baseReplies();
    replies['POST /api/outfits/generate'] = new Promise(resolve => {
      finish = resolve;
    });
    stubServer(replies);
    const page = renderPage();
    await generate();

    page.unmount();
    renderPage();
    finish(new Response(JSON.stringify(GENERATED)));

    await screen.findByText('Sharp and simple.');
  });

  it('saves a liked outfit with the request it was made for, and keeps it in its place', async () => {
    const fetchMock = stubServer(baseReplies());
    const page = renderPage();
    await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');
    await generate();
    await screen.findByText('Sharp and simple.');
    page.unmount();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Like and save' }));

    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Liked and saved' })).disabled).toBe(true);
    screen.getByRole('link', { name: 'See saved outfits' });
    screen.getByText('Sharp and simple.');
    screen.getByText('Pin one side back.');
    const saveCall = fetchMock.mock.calls.find(([url]) => url.endsWith('/api/outfits/save'));
    expect(JSON.parse(String(saveCall?.[1]?.body))).toMatchObject({
      itemIds: ['1', '2'],
      prompt: 'Dinner',
      justification: 'Sharp and simple.',
      stylingSuggestions: ['Tuck in the blouse.'],
      worn: [{ itemId: '1', how: 'back to front' }],
      hairTip: 'Pin one side back.',
    });
  });

  it.each([
    ['a pair of shoes', ['Tops', 'Bottoms']],
    ['a pair of shoes', ['Dresses']],
    ['a top and a bottom', ['Shoes', 'Bags']],
    ['a top, a bottom and a pair of shoes', []],
  ])('asks for %s when the wardrobe has only %j', async (missing, categories) => {
    const items = categories.map((category, index) => wardrobeItem(`${index}`, category, category));
    stubServer({ ...baseReplies(), 'GET /api/items': { body: items } });
    renderPage();
    expect(await screen.findByRole('heading', { name: `Add ${missing} first` })).toBeTruthy();
    expect(screen.queryByLabelText("What's it for?")).toBeNull();
  });

  it('needs no shoes when the profile says so', async () => {
    const profile = { 'GET /api/user/profile': { body: { comfortNeeds: ['No shoes in my outfits'] } } };
    stubServer({ ...baseReplies(), ...profile, 'GET /api/items': { body: [wardrobeItem('1', 'Silk Blouse', 'Tops')] } });
    renderPage();
    await screen.findByRole('heading', { name: 'Add a bottom first' });
    screen.getByText(/An outfit needs a top and a bottom\./);
    cleanup();

    const dress = wardrobeItem('1', 'Silk Dress', 'Dresses');
    stubServer({ ...baseReplies(), ...profile, 'GET /api/items': { body: [dress] } });
    renderPage();
    expect(await screen.findByLabelText("What's it for?")).toBeTruthy();
  });

  describe('comfort', () => {
    const rated = (count: number, comfort: string) =>
      ['Tops', 'Bottoms', 'Shoes'].flatMap(category =>
        Array.from({ length: count }, (_, index) => wardrobeItem(`${category}-${index}`, `${category} ${index}`, category, { comfort }))
      );
    const showWith = (items: ReturnType<typeof rated>) => {
      const fetchMock = stubServer({ ...baseReplies(), 'GET /api/items': { body: items } });
      renderPage();
      return fetchMock;
    };

    it('asks how long an outfit should stay comfortable, for any plan', async () => {
      const fetchMock = showWith(rated(3, 'all-day'));
      await ask(/stay comfortable/);
      await userEvent.click(screen.getByLabelText('All day'));
      await userEvent.type(screen.getByLabelText("What's it for?"), 'A wedding');
      await generate();
      await screen.findByText('Sharp and simple.');
      expect(lastRequest(fetchMock)).toMatchObject({ prompt: 'A wedding. Stays comfortable: all day', comfort: 'all-day' });
    });

    it('does not ask with fewer than three rated tops, bottoms and shoes', async () => {
      const fetchMock = showWith(rated(3, 'all-day').slice(1));
      await screen.findByRole('button', { name: /the weather/ });
      expect(screen.queryByRole('button', { name: /stay comfortable/ })).toBeNull();
      await generate();
      await screen.findByText('Sharp and simple.');
      expect(lastRequest(fetchMock)).toEqual({ selectedItemIds: [] });
    });

    it('does not offer all day when too few pieces last that long', async () => {
      showWith(rated(3, 'few-hours'));
      await ask(/stay comfortable\? As long as the plan needs/);
      screen.getByLabelText('A few hours');
      expect(screen.queryByLabelText('All day')).toBeNull();
    });

    it.each([
      ['all-day', 'all-day', 'Comfortable all day'],
      ['few-hours', 'all-day', 'Comfortable for a few hours, because of the Silk Blouse'],
      ['few-minutes', 'few-hours', 'Comfortable for a few minutes, because of the Silk Blouse'],
      ['all-day', undefined, null],
    ])('says how long an outfit lasts: %s and %s', async (blouse, trousers, expected) => {
      showWith([
        wardrobeItem('1', 'Silk Blouse', 'Tops', { comfort: blouse }),
        wardrobeItem('2', 'Wool Trousers', 'Bottoms', { comfort: trousers }),
        wardrobeItem('3', 'Suede Loafers', 'Shoes'),
      ]);
      await generate();
      await screen.findByText('Sharp and simple.');
      expect(screen.queryByText(/^Comfortable /)?.textContent ?? null).toBe(expected);
    });

    it('shows saved outfits that last and suit the weather, in place of making new ones', async () => {
      const rows = [
        ...rated(3, 'all-day'),
        wardrobeItem('coat', 'Wool Coat', 'Outerwear', { warmth: 'warm' }),
        wardrobeItem('heels', 'Heels', 'Shoes', { comfort: 'few-hours' }),
      ];
      const savedOutfit = (id: string, itemIds: string[]) => ({ id, itemIds, itemTitles: itemIds, prompt: id, createdAt: '2026-01-01T00:00:00Z' });
      stubServer({
        ...baseReplies(),
        'GET /api/items': { body: rows },
        'GET /api/weather': { body: { weather: { city: 'Oslo', feelsLike: 40 } } },
        'GET /api/outfits/saved': {
          body: [
            savedOutfit('Warm and lasting', ['Tops-0', 'Bottoms-0', 'Shoes-0', 'coat']),
            savedOutfit('No coat', ['Tops-0', 'Bottoms-0', 'Shoes-0']),
            savedOutfit('With heels', ['Tops-0', 'Bottoms-0', 'heels', 'coat']),
            savedOutfit('Piece is gone', ['Tops-0', 'Bottoms-0', 'Shoes-0', 'coat', 'sold']),
          ],
        },
      });
      renderPage();
      await ask(/stay comfortable/);
      await userEvent.click(screen.getByLabelText('All day'));
      await userEvent.click(await screen.findByRole('button', { name: /Ready to wear · 1 saved outfit for 40°F in Oslo/ }));
      screen.getByText('Warm and lasting');
      expect(screen.queryByText('No coat')).toBeNull();

      await userEvent.click(screen.getByLabelText('A few hours'));
      screen.getByText('With heels');
      // A temperature in the plan counts for more than today's weather
      await ask(/the weather/);
      await userEvent.selectOptions(screen.getByLabelText('Temperature'), '70');
      expect(screen.queryByText('Warm and lasting')).toBeNull();
      screen.getByText('No coat');
    });

    it('lets the user write the next plan while outfits are being made', async () => {
      stubServer({ ...baseReplies(), 'POST /api/outfits/generate': new Promise(() => {}) });
      renderPage();
      await generate();
      await screen.findByRole('button', { name: 'Making outfits...' });
      await userEvent.type(screen.getByLabelText("What's it for?"), 'Dinner');
      expect(screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value).toBe('Dinner');
    });
  });

  describe('once there are outfits', () => {
    const occasion = () => screen.queryByLabelText<HTMLTextAreaElement>("What's it for?");

    it('folds the form to the plan, which can still be changed after coming back', async () => {
      stubServer(baseReplies());
      const page = renderPage();
      await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');
      await generate();
      await screen.findByText('Sharp and simple.');
      screen.getByText('Dinner');
      expect(occasion()).toBeNull();

      page.unmount();
      renderPage();
      await changePlan();
      await waitFor(() => expect(occasion()?.value).toBe('Dinner'));
      screen.getByText('Sharp and simple.');
    });

    it('keeps the form open for someone who is writing the next plan', async () => {
      let finish: (response: Response) => void = () => {};
      const answer = new Promise<Response>(resolve => {
        finish = resolve;
      });
      stubServer({ ...baseReplies(), 'POST /api/outfits/generate': answer });
      renderPage();
      await generate();
      await userEvent.type(screen.getByLabelText("What's it for?"), 'Tomorrow');
      finish(new Response(JSON.stringify(GENERATED)));

      await screen.findByText('Sharp and simple.');
      expect(occasion()?.value).toBe('Tomorrow');
    });

    it('keeps the form open when a new set cannot be made', async () => {
      const replies = baseReplies();
      stubServer(replies);
      renderPage();
      await generate();
      await changePlan();
      replies['POST /api/outfits/generate'] = { status: 503, body: { error: 'The AI is busy.' } };
      await generate();

      await screen.findByText('The AI is busy.');
      expect(occasion()).toBeTruthy();
    });
  });

  describe('clearing', () => {
    const occasion = () => screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value;
    const clearAll = async () => userEvent.click(await screen.findByRole('button', { name: 'Clear all' }));
    const undo = async () => userEvent.click(screen.getByRole('button', { name: 'Undo clearing' }));

    it('empties the form and removes the outfits, for good after leaving the page', async () => {
      stubServer(baseReplies());
      const page = renderPage();
      await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');
      await generate();
      await screen.findByText('Sharp and simple.');
      await clearAll();

      expect(document.activeElement?.textContent).toBe('Form and outfits cleared.');
      expect(occasion()).toBe('');
      expect(screen.queryByText('Sharp and simple.')).toBeNull();
      expect(screen.queryByRole('region', { name: 'Not quite right?' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();

      page.unmount();
      renderPage();
      await screen.findByRole('button', { name: 'Make 5 outfits' });
      expect(screen.queryByText('Sharp and simple.')).toBeNull();
    });

    it('brings back the outfits and the plan', async () => {
      stubServer(baseReplies());
      renderPage();
      await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');
      await generate();
      await clearAll();
      await undo();

      screen.getByText('Sharp and simple.');
      screen.getByText('Dinner');
      expect(screen.queryByText('Form and outfits cleared.')).toBeNull();
      await changePlan();
      expect(occasion()).toBe('Dinner');
    });

    it('goes back to the usual answers, and brings back the others', async () => {
      stubServer({ ...baseReplies(), 'GET /api/user/profile': { body: { usualBoldness: 'Safe' } } });
      renderPage();
      await ask(/How bold\? Easy/);
      expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();
      await userEvent.click(screen.getByLabelText('Bold'));
      await ask(/certain piece/);
      await userEvent.type(screen.getByPlaceholderText(/Search and add items/), 'silk');
      await userEvent.click(await screen.findByText('Silk Blouse'));
      await clearAll();

      screen.getByText('Form cleared.');
      screen.getByRole('button', { name: /How bold\? Easy/ });
      screen.getByRole('button', { name: /certain piece\? No/ });
      await undo();
      screen.getByRole('button', { name: /How bold\? Unusual/ });
      screen.getByRole('button', { name: /certain piece\? Silk Blouse/ });
    });

    it('can still be undone when a new set cannot be made', async () => {
      const replies = baseReplies();
      stubServer(replies);
      renderPage();
      await generate();
      await clearAll();
      replies['POST /api/outfits/generate'] = { status: 503, body: { error: 'The AI is busy.' } };
      await generate();
      await screen.findByText('The AI is busy.');
      await undo();

      screen.getByText('Sharp and simple.');
    });

    it('cannot be undone once there is a new set', async () => {
      stubServer(baseReplies());
      renderPage();
      await generate();
      await clearAll();
      await generate();

      await screen.findByText('Sharp and simple.');
      expect(screen.queryByRole('button', { name: 'Undo clearing' })).toBeNull();
    });
  });

  it('forgets generated outfits on sign-out', async () => {
    stubServer(baseReplies());
    const page = renderPage();
    await generate();
    await screen.findByText('Sharp and simple.');
    page.unmount();

    forgetGeneratedOutfits('user-1');
    renderPage();

    await screen.findByRole('button', { name: 'Make 5 outfits' });
    expect(screen.queryByText('Sharp and simple.')).toBeNull();
  });

  it('sends the chosen items and the request, and shows the tries that are left', async () => {
    const replies = baseReplies();
    const fetchMock = stubServer(replies);
    renderPage();
    await screen.findByText('10 tries left today');
    await userEvent.type(screen.getByLabelText("What's it for?"), 'Dinner');
    await ask(/certain piece/);
    await userEvent.type(screen.getByPlaceholderText(/Search and add items/), 'silk');
    await userEvent.click(await screen.findByText('Silk Blouse'));

    replies['GET /api/outfits/status'] = { body: { clicksUsed: 1, maxClicks: 10, remaining: 9 } };
    await generate();

    await screen.findByText('Pick one for 5 new outfits. 9 tries left today.');
    await changePlan();
    const call = fetchMock.mock.calls.find(([url]) => url.endsWith('/api/outfits/generate'));
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ prompt: 'Dinner', selectedItemIds: ['1'] });
    expect(screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value).toBe('Dinner');
  });

  it('says what each closed question means before the user answers any', async () => {
    stubServer({ ...baseReplies(), 'GET /api/user/profile': { body: { usualBoldness: 'Balanced' } } });
    renderPage();
    await screen.findByRole('button', { name: 'How bold? Familiar, with one unexpected piece' });
    screen.getByRole('button', { name: "What's the weather? Any, no city in your profile" });
    screen.getByRole('button', { name: 'How formal? Whatever suits the plan' });
    screen.getByRole('button', { name: 'Want to wear a certain piece? No, any of your clothes' });
    screen.getByRole('button', { name: 'Anything to avoid or include? No' });
  });

  it('puts every answer into the request, in words', async () => {
    const fetchMock = stubServer(baseReplies());
    renderPage();
    await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner with friends.');
    await ask(/How formal/);
    await userEvent.click(screen.getByLabelText('Formal'));
    await ask(/How bold/);
    await userEvent.click(screen.getByLabelText('Bold'));
    await ask(/the weather/);
    await userEvent.selectOptions(screen.getByLabelText('Temperature'), '65°F, mild');
    await userEvent.click(screen.getByLabelText('It might rain'));
    await ask(/avoid or include/);
    await userEvent.type(screen.getByRole('textbox', { name: 'Anything to avoid or include?' }), 'no suede');
    await generate();

    await screen.findByText('Sharp and simple.');
    expect(requestedPrompt(fetchMock)).toBe(
      'Dinner with friends. Formality: formal (dressed up, like for a wedding). Boldness: bold (unusual pairings and statement pieces). ' +
        'Temperature: 65°F. It might rain. Avoid or include: no suede'
    );
  });

  it('leaves out an answer that was cleared', async () => {
    const fetchMock = stubServer(baseReplies());
    renderPage();
    await ask(/How bold/);
    await userEvent.click(screen.getByLabelText('Safe'));
    await userEvent.click(screen.getByLabelText('A mix, from easy to daring'));
    await generate();

    await screen.findByText('Sharp and simple.');
    expect(requestedPrompt(fetchMock)).toBeUndefined();
  });

  it('begins the plan with a starter, and hides the starters once there is text to lose', async () => {
    stubServer(baseReplies());
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Dinner date' }));
    await userEvent.keyboard('home');

    expect(screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value).toBe('Dinner date at home');
    expect(screen.queryByRole('button', { name: 'Wedding' })).toBeNull();
  });

  it('starts with the usual boldness, which can be cleared for one request', async () => {
    const fetchMock = stubServer({ ...baseReplies(), 'GET /api/user/profile': { body: { usualBoldness: 'Safe' } } });
    renderPage();
    await ask(/How bold\? Easy, familiar combinations/);
    expect(screen.getByLabelText<HTMLInputElement>('Safe').checked).toBe(true);
    await userEvent.click(screen.getByLabelText('A mix, from easy to daring'));
    await generate();

    await screen.findByText('Sharp and simple.');
    expect(requestedPrompt(fetchMock)).toBeUndefined();
  });

  it('starts in the unit of the profile, and converts the temperature when the unit changes', async () => {
    stubServer({ ...baseReplies(), 'GET /api/user/profile': { body: { heightUnit: 'cm' } } });
    renderPage();
    await ask(/the weather/);
    await screen.findByRole('option', { name: '18°C, mild' });
    await userEvent.selectOptions(screen.getByLabelText('Temperature'), '18°C, mild');
    await userEvent.click(screen.getByLabelText('°F'));

    expect(screen.getByLabelText<HTMLSelectElement>('Temperature').value).toBe('65');
  });

  it('asks about rain or snow once there is a temperature, and tells the stylist which', async () => {
    const fetchMock = stubServer(baseReplies());
    renderPage();
    await ask(/the weather/);
    const temperature = screen.getByLabelText('Temperature');
    expect(screen.queryByLabelText(/It might/)).toBeNull();

    await userEvent.selectOptions(temperature, '65°F, mild');
    await userEvent.click(screen.getByLabelText('It might rain'));
    await userEvent.selectOptions(temperature, '35°F, cold');
    expect(screen.getByLabelText<HTMLInputElement>('It might rain or snow').checked).toBe(true);
    await userEvent.selectOptions(temperature, '30°F, freezing');
    screen.getByLabelText('It might snow');
    await ask(/What's the weather\? 30°F, freezing, might snow/);
    await generate();

    await screen.findByText('Sharp and simple.');
    expect(requestedPrompt(fetchMock)).toBe('Temperature: 30°F. It might snow');
  });

  describe('with a city in the profile', () => {
    const inOslo = { 'GET /api/weather': { body: { weather: { city: 'Oslo', feelsLike: 31 } } } };

    it('starts from the weather at home, and tells the stylist where it comes from', async () => {
      const fetchMock = stubServer({ ...baseReplies(), ...inOslo });
      renderPage();
      await screen.findByRole('button', { name: "What's the weather? 30°F, freezing, in Oslo" });
      await generate();

      await screen.findByText('30°F at home');
      expect(requestedPrompt(fetchMock)).toBe('Temperature: 30°F at home');
    });

    it('starts in the unit of the profile', async () => {
      stubServer({ ...baseReplies(), ...inOslo, 'GET /api/user/profile': { body: { heightUnit: 'cm' } } });
      renderPage();
      await screen.findByRole('button', { name: "What's the weather? 0°C, freezing, in Oslo" });
    });

    it.each([
      ['50°F, cool', "What's the weather? 50°F, cool", 'Temperature: 50°F'],
      ['Any temperature', "What's the weather? Any temperature", undefined],
    ])('lets the user pick %s instead', async (choice, line, prompt) => {
      const fetchMock = stubServer({ ...baseReplies(), ...inOslo });
      renderPage();
      await ask(/in Oslo/);
      await userEvent.selectOptions(screen.getByLabelText('Temperature'), choice);
      screen.getByRole('button', { name: line });
      await generate();

      await screen.findByText('Sharp and simple.');
      expect(requestedPrompt(fetchMock)).toBe(prompt);
    });

    it('uses the weather of now when an earlier plan is opened again', async () => {
      stubServer({ ...baseReplies(), ...inOslo });
      const page = renderPage();
      await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');
      await screen.findByRole('button', { name: /in Oslo/ });
      await generate();
      await screen.findByText('Sharp and simple.');
      page.unmount();

      stubServer({ ...baseReplies(), 'GET /api/weather': { body: { weather: { city: 'Oslo', feelsLike: 50 } } } });
      renderPage();
      await changePlan();
      await screen.findByRole('button', { name: "What's the weather? 50°F, cool, in Oslo" });
      expect(screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value).toBe('Dinner');
    });

    it('uses the weather now for an earlier plan that was made without it', async () => {
      stubServer(baseReplies());
      const page = renderPage();
      await generate();
      await screen.findByText('Sharp and simple.');
      page.unmount();

      stubServer({ ...baseReplies(), ...inOslo });
      renderPage();
      await changePlan();
      await screen.findByRole('button', { name: "What's the weather? 30°F, freezing, in Oslo" });
    });

    it.each([
      ['did not load', { city: 'Oslo' }, "Any, your weather didn't load"],
      ['is not known without a city', {}, 'Any, no city in your profile'],
    ])('says so when the weather %s', async (_, profile, answer) => {
      stubServer({ ...baseReplies(), 'GET /api/user/profile': { body: profile }, 'GET /api/weather': { body: { weather: null } } });
      renderPage();
      await screen.findByRole('button', { name: `What's the weather? ${answer}` });
    });
  });

  it.each([
    ['-20°F, bitterly cold', '-28°C, bitterly cold'],
    ['125°F, extremely hot', '52°C, extremely hot'],
  ])('covers a day of %s in both units', async (fahrenheit, celsius) => {
    stubServer(baseReplies());
    renderPage();
    await ask(/the weather/);
    await userEvent.selectOptions(screen.getByLabelText('Temperature'), fahrenheit);
    await userEvent.click(screen.getByLabelText('°C'));
    screen.getByRole('option', { name: celsius, selected: true });
  });

  describe('adjusting a set', () => {
    const adjust = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

    it('makes a new set from the same plan and items, with one thing changed', async () => {
      const replies = baseReplies();
      const fetchMock = stubServer(replies);
      const page = renderPage();
      await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');
      await ask(/certain piece/);
    await userEvent.type(screen.getByPlaceholderText(/Search and add items/), 'silk');
      await userEvent.click(await screen.findByText('Silk Blouse'));
      await generate();
      await screen.findByText('Sharp and simple.');
      page.unmount();
      renderPage();

      replies['POST /api/outfits/generate'] = { body: { ...GENERATED, outfits: [{ ...OUTFIT, justification: 'Louder.' }] } };
      await adjust('Bolder');

      await screen.findByText('Louder.');
      expect(lastRequest(fetchMock)).toEqual({
        prompt: 'Dinner. Boldness: bold (unusual pairings and statement pieces)',
        selectedItemIds: ['1'],
      });
      screen.getByText('Dinner. Unusual pairings and statement pieces');
      await changePlan();
      expect(screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value).toBe('Dinner');
      screen.getByRole('button', { name: 'How bold? Unusual pairings and statement pieces' });
    });

    it('offers only changes that are possible', async () => {
      stubServer(baseReplies());
      renderPage();
      await ask(/How bold/);
      await userEvent.click(screen.getByLabelText('Safe'));
      await ask(/How formal/);
      await userEvent.click(screen.getByLabelText('Formal'));
      await generate();

      const options = within(await screen.findByRole('region', { name: 'Not quite right?' })).getAllByRole('button');
      expect(options.map(option => option.textContent)).toEqual(['Bolder', 'More casual', 'Warmer', 'Cooler']);
    });

    it('replaces an earlier wish to dress cooler', async () => {
      const fetchMock = stubServer(baseReplies());
      renderPage();
      await ask(/avoid or include/);
      await userEvent.type(screen.getByRole('textbox', { name: 'Anything to avoid or include?' }), 'no suede');
      await generate();
      await adjust('Cooler');
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Cooler' })).toBeNull());
      await adjust('Warmer');

      await screen.findByRole('button', { name: 'Cooler' });
      expect(requestedPrompt(fetchMock)).toBe('Avoid or include: no suede, dress warmer');
    });

    it('keeps the outfits and says so when a new set cannot be made', async () => {
      const replies = baseReplies();
      stubServer(replies);
      renderPage();
      await generate();
      await screen.findByText('Sharp and simple.');
      replies['POST /api/outfits/generate'] = { status: 503, body: { error: 'The AI is busy.' } };
      await adjust('Safer');

      await within(screen.getByRole('region', { name: 'Not quite right?' })).findByText('The AI is busy.');
      screen.getByText('Sharp and simple.');
    });
  });

  it('keeps the request while the user looks at saved outfits', async () => {
    stubServer(baseReplies());
    renderPage();
    await userEvent.type(await screen.findByLabelText("What's it for?"), 'Dinner');

    await openSaved();
    await userEvent.click(screen.getByRole('link', { name: 'Create' }));

    expect(screen.getByLabelText<HTMLTextAreaElement>("What's it for?").value).toBe('Dinner');
  });

  it('says why outfits could not be made', async () => {
    stubServer({ ...baseReplies(), 'POST /api/outfits/generate': { status: 503, body: { error: 'The AI is busy.' } } });
    renderPage();
    await generate();

    await screen.findByText('The AI is busy.');
  });

  it('stops at the daily limit', async () => {
    stubServer({ ...baseReplies(), 'GET /api/outfits/status': { body: { clicksUsed: 10, maxClicks: 10, remaining: 0 } } });
    renderPage();

    await screen.findByText(/No tries left today/);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Make 5 outfits' }).disabled).toBe(true);
  });

  it('sends the user to the wardrobe when it is too small for an outfit', async () => {
    stubServer({ ...baseReplies(), 'GET /api/items': { body: [wardrobeItem('1', 'Silk Blouse', 'Tops')] } });
    renderPage();

    const link = await screen.findByRole('link', { name: 'Go to your wardrobe' });
    expect(link.getAttribute('href')).toBe('/wardrobe');
    expect(screen.queryByLabelText("What's it for?")).toBeNull();
  });

  describe('feedback', () => {
    const LIKED = { id: 'f1', itemIds: ['1', '9'], itemTitles: ['Old name', '- Lost Hat'], type: 'like', feedback: 'So good', prompt: 'Dinner', createdAt: '2026-01-02T12:00:00Z' };
    const dislike = async (reason: string) => {
      await userEvent.click(await screen.findByRole('button', { name: 'Dislike' }));
      await userEvent.type(screen.getByLabelText(/What was off/), reason);
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    };
    const like = async () => userEvent.click(await screen.findByRole('button', { name: 'Like and save' }));

    it('likes an outfit at the first press, and adds it to the history', async () => {
      const replies: Parameters<typeof stubServer>[0] = { ...baseReplies(), 'POST /api/outfits/feedback': { body: LIKED } };
      const fetchMock = stubServer(replies);
      renderPage();
      await generate();
      replies['GET /api/outfits/feedback'] = { body: [LIKED] };
      await like();

      await screen.findByText('Liked and saved');
      await userEvent.click(await screen.findByRole('button', { name: /Your likes and dislikes · 1/ }));
      screen.getByText('Silk Blouse + Lost Hat');
      screen.getByText('"So good"');
      screen.getByText('You asked for: Dinner');
      const call = fetchMock.mock.calls.find(([url, options]) => url.endsWith('/feedback') && options?.method === 'POST');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({
        itemIds: ['1', '2'],
        itemTitles: ['Silk Blouse', 'Wool Trousers'],
        type: 'like',
      });
    });

    it('asks what works after a like, and stops asking once the user has said', async () => {
      const { feedback: _reason, ...unexplained } = LIKED;
      const replies: Parameters<typeof stubServer>[0] = {
        ...baseReplies(),
        'POST /api/outfits/feedback': { body: unexplained },
        'PUT /api/outfits/feedback/f1': { body: {} },
      };
      const fetchMock = stubServer(replies);
      renderPage();
      await generate();
      replies['GET /api/outfits/feedback'] = { body: [unexplained] };
      await like();
      await userEvent.click(await screen.findByRole('button', { name: 'Say what works' }));
      await userEvent.type(screen.getByLabelText('What works?'), 'So good');
      replies['GET /api/outfits/feedback'] = { body: [LIKED] };
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(screen.queryByRole('button', { name: 'Say what works' })).toBeNull());
      const call = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ feedback: 'So good' });
    });

    it('says so when half of a like fails, and does not save the outfit twice after trying again', async () => {
      const replies: Parameters<typeof stubServer>[0] = {
        ...baseReplies(),
        'POST /api/outfits/feedback': { status: 500, body: { error: 'Not saved' } },
      };
      const fetchMock = stubServer(replies);
      renderPage();
      await generate();
      await like();

      expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
      replies['POST /api/outfits/feedback'] = { body: { id: 'f1' } };
      await like();

      await screen.findByRole('button', { name: 'Liked and saved' });
      expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/outfits/save'))).toHaveLength(1);
    });

    it('takes back a like, and the saved outfit with it', async () => {
      const fetchMock = stubServer({
        ...baseReplies(),
        'DELETE /api/outfits/saved/saved1': { body: {} },
        'DELETE /api/outfits/feedback/f1': { body: {} },
      });
      renderPage();
      await generate();
      await like();
      expect(screen.queryByRole('button', { name: 'Dislike' })).toBeNull();
      await userEvent.click(await screen.findByRole('button', { name: 'Undo the like of outfit 1' }));

      await screen.findByRole('button', { name: 'Like and save' });
      screen.getByRole('button', { name: 'Dislike' });
      expect(screen.queryByRole('link', { name: 'See saved outfits' })).toBeNull();
      const deleted = fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE').map(([url]) => new URL(url).pathname);
      expect(deleted).toEqual(['/api/outfits/saved/saved1', '/api/outfits/feedback/f1']);
    });

    it('saves an outfit that was liked before a like also saved it', async () => {
      const outfits = [{ ...OUTFIT, likeId: 'f0' }];
      const fetchMock = stubServer({ ...baseReplies(), 'POST /api/outfits/generate': { body: { ...GENERATED, outfits } } });
      renderPage();
      await generate();
      await like();

      await screen.findByRole('button', { name: 'Liked and saved' });
      const posted = fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST').map(([url]) => new URL(url).pathname);
      // It had no picture, so one is drawn. There is no second like
      expect(posted).toEqual(['/api/outfits/generate', '/api/outfits/save', '/api/outfits/picture']);
    });

    it('folds a disliked outfit to a line that says so, and brings it back on Undo', async () => {
      const disliked = { ...LIKED, type: 'dislike', feedback: 'Too plain' };
      const replies: Parameters<typeof stubServer>[0] = {
        ...baseReplies(),
        'POST /api/outfits/feedback': { body: disliked },
        'DELETE /api/outfits/feedback/f1': { status: 500, body: {} },
      };
      stubServer(replies);
      renderPage();
      await generate();
      replies['GET /api/outfits/feedback'] = { body: [disliked] };
      await dislike('Too plain');

      const line = await screen.findByText(/Your next outfits will take what you said into account/);
      expect(line.textContent).toContain('Outfit 1: dislike saved.');
      await waitFor(() => expect(document.activeElement).toBe(line));
      expect(screen.queryByText('Sharp and simple.')).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
      screen.getByRole('button', { name: 'Bolder' });

      const undo = () => userEvent.click(screen.getByRole('button', { name: 'Undo the dislike of outfit 1' }));
      await undo();
      expect((await screen.findByRole('alert')).textContent).toBe('Failed to delete feedback');
      replies['DELETE /api/outfits/feedback/f1'] = { body: {} };
      await undo();
      await screen.findByText('Sharp and simple.');
      screen.getByRole('button', { name: 'Dislike' });
    });

    describe('what a dislike says about a piece', () => {
      const DISLIKED = { ...LIKED, type: 'dislike', feedback: 'The blouse is too tight for a blazer' };
      const BLOUSE = wardrobeItem('1', 'Silk Blouse', 'Tops', { subCategory: 'Blouses', description: 'Ivory silk', fit: 'regular' });
      const UPDATE = { itemId: '1', note: 'Too tight to wear over a blazer.', details: { fit: 'slim' } };
      const dislikeWith = async (updates: { status?: number; body: unknown }) => {
        const replies: Parameters<typeof stubServer>[0] = {
          ...baseReplies(),
          'GET /api/items': { body: [BLOUSE, wardrobeItem('2', 'Wool Trousers', 'Bottoms'), wardrobeItem('3', 'Suede Loafers', 'Shoes')] },
          'POST /api/outfits/feedback': { body: DISLIKED },
          'POST /api/outfits/feedback/f1/item-updates': updates,
          'PUT /api/items/1': { status: 500, body: { error: 'Not saved' } },
        };
        const fetchMock = stubServer(replies);
        const page = renderPage();
        await generate();
        await screen.findByText('Sharp and simple.');
        replies['GET /api/outfits/feedback'] = { body: [DISLIKED] };
        await dislike(DISLIKED.feedback);
        return { fetchMock, replies, page };
      };
      const offer = () => screen.findByRole('region', { name: 'Update Silk Blouse' });

      it('adds the note and the new detail to the piece once the user agrees', async () => {
        const { fetchMock, replies } = await dislikeWith({ body: [UPDATE] });
        within(await offer()).getByText('Too tight to wear over a blazer.');
        within(await offer()).getByText('Fit: Slim (was Regular)');
        const save = async () => userEvent.click(within(await offer()).getByRole('button', { name: 'Save' }));
        await save();
        expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
        replies['PUT /api/items/1'] = { body: {} };
        await save();

        await screen.findByText('Saved to Silk Blouse.');
        expect(screen.queryByRole('region', { name: 'Update Silk Blouse' })).toBeNull();
        const change = fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT').pop();
        expect(JSON.parse(String(change?.[1]?.body))).toEqual({
          description: 'Ivory silk. Too tight to wear over a blazer.',
          subCategory: 'Blouses',
          fit: 'slim',
        });
      });

      it('checks a dislike only once, also after a reload', async () => {
        const { fetchMock, page } = await dislikeWith({ body: [UPDATE] });
        await offer();
        page.unmount();
        renderPage();
        await screen.findByText('Outfit 1: dislike saved.');
        await screen.findByRole('button', { name: /Your likes and dislikes/ });
        expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/item-updates'))).toHaveLength(1);
      });

      it('changes nothing when the user skips it', async () => {
        const { fetchMock } = await dislikeWith({ body: [UPDATE] });
        await userEvent.click(within(await offer()).getByRole('button', { name: 'Skip' }));
        expect(screen.queryByRole('region', { name: 'Update Silk Blouse' })).toBeNull();
        expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false);
      });

      it('says so when the check fails, and keeps the dislike', async () => {
        await dislikeWith({ status: 503, body: {} });
        await screen.findByText("We couldn't check what this says about your pieces.");
        screen.getByText('Outfit 1: dislike saved.');
      });

      it('does not check a dislike without a reason', async () => {
        const fetchMock = stubServer(baseReplies());
        renderPage();
        await generate();
        await userEvent.click(await screen.findByRole('button', { name: 'Dislike' }));
        await userEvent.click(screen.getByRole('button', { name: 'Save' }));
        await screen.findByText('Outfit 1: dislike saved.');
        expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/item-updates'))).toBe(false);
      });
    });

    it('asks which piece is uncomfortable, and remembers it', async () => {
      const fetchMock = stubServer({ ...baseReplies(), 'POST /api/outfits/feedback': { body: { id: 'f1' } }, 'PUT /api/items/2': { body: {} } });
      renderPage();
      await generate();
      await userEvent.click(await screen.findByRole('button', { name: 'Dislike' }));
      expect(screen.queryByText(/Which piece/)).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'uncomfortable' }));
      await userEvent.click(screen.getByRole('button', { name: 'Wool Trousers' }));
      await userEvent.click(screen.getByLabelText('A few hours'));
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(screen.queryByText('Sharp and simple.')).toBeNull());
      const change = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT');
      expect(JSON.parse(String(change?.[1]?.body))).toEqual({ comfort: 'few-hours', discomforts: [], wearableWhen: '' });
    });

    it('keeps the outfit and says so when feedback cannot be saved', async () => {
      stubServer({ ...baseReplies(), 'POST /api/outfits/feedback': { status: 500, body: { error: 'Not saved' } } });
      renderPage();
      await generate();
      await dislike('Too plain');

      expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
      expect(screen.getByLabelText<HTMLTextAreaElement>(/What was off/).value).toBe('Too plain');
      screen.getByText('Sharp and simple.');
    });

    it('does not save an outfit with an item that is gone', async () => {
      const outfits = [{ ...OUTFIT, items: ['Silk Blouse', 'Lost Hat'] }];
      const fetchMock = stubServer({ ...baseReplies(), 'POST /api/outfits/generate': { body: { ...GENERATED, outfits } } });
      renderPage();
      await generate();
      await like();

      expect((await screen.findByRole('alert')).textContent).toContain('Lost Hat');
      expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/api/outfits/save'))).toBe(false);
    });

    it('says so when an entry cannot be deleted from the history', async () => {
      vi.stubGlobal('confirm', () => true);
      stubServer({
        ...baseReplies(),
        'GET /api/outfits/feedback': { body: [LIKED] },
        'DELETE /api/outfits/feedback/f1': { status: 500, body: {} },
      });
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: /Your likes and dislikes/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

      expect((await screen.findByRole('alert')).textContent).toContain("couldn't delete this feedback");
    });

    it('deletes an entry from the history', async () => {
      vi.stubGlobal('confirm', () => true);
      const replies: Parameters<typeof stubServer>[0] = {
        ...baseReplies(),
        'GET /api/outfits/feedback': { body: [LIKED] },
        'DELETE /api/outfits/feedback/f1': { body: {} },
      };
      stubServer(replies);
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: /Your likes and dislikes/ }));
      replies['GET /api/outfits/feedback'] = { body: [] };
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() => expect(screen.queryByRole('button', { name: /Your likes and dislikes/ })).toBeNull());
    });
  });

  describe('pictures of generated outfits', () => {
    const TROUSERS_ONLY = { ...OUTFIT, items: ['Wool Trousers'], justification: 'Bare.' };
    const PICTURE = { imageUrl: 'https://storage.test/new.webp', isOutdated: false, drawnFromPhotos: [] };
    const withPictures = (pictures: object[], remaining = 10): Parameters<typeof stubServer>[0] => ({
      ...baseReplies(),
      'POST /api/outfits/generate': { body: { ...GENERATED, outfits: [OUTFIT, TROUSERS_ONLY] } },
      'GET /api/outfits/pictures': { body: { pictures, remaining } },
      'POST /api/outfits/picture': { body: PICTURE },
    });
    const pictureRequests = (fetchMock: ReturnType<typeof stubServer>) =>
      fetchMock.mock.calls
        .filter(([url]) => url.endsWith('/api/outfits/picture'))
        .map(([, options]) => JSON.parse(String(options?.body)));
    const shownPictures = () =>
      screen.queryAllByRole<HTMLImageElement>('img', { name: 'The outfit, drawn by AI' }).map(picture => picture.src);
    const drawButtons = () => screen.findAllByRole<HTMLButtonElement>('button', { name: 'See it on a mannequin' });

    it('shows a picture that is already made, whatever the order of its pieces, and asks for no new one', async () => {
      const fetchMock = stubServer(withPictures([{ itemIds: ['2', '1'], imageUrl: 'https://storage.test/old.webp' }]));
      renderPage();
      await generate();

      await waitFor(() => expect(shownPictures()).toEqual(['https://storage.test/old.webp']));
      expect(await drawButtons()).toHaveLength(1);
      expect(pictureRequests(fetchMock)).toEqual([]);
    });

    it('draws one outfit when its button is pressed', async () => {
      const fetchMock = stubServer(withPictures([]));
      renderPage();
      await generate();
      await screen.findByText('10 new pictures left today');
      await userEvent.click((await drawButtons())[0]);

      await waitFor(() => expect(shownPictures()).toEqual([PICTURE.imageUrl]));
      expect(pictureRequests(fetchMock)).toEqual([{ itemIds: ['1', '2'], redraw: false }]);
      screen.getByText('9 new pictures left today');
    });

    it('draws every outfit without a picture with one press', async () => {
      const fetchMock = stubServer(withPictures([]));
      renderPage();
      await generate();
      await userEvent.click(await screen.findByRole('button', { name: 'See them all on a mannequin' }));

      await waitFor(() => expect(shownPictures()).toHaveLength(2));
      expect(pictureRequests(fetchMock).map(({ itemIds }) => itemIds)).toEqual([['1', '2'], ['2']]);
      expect(screen.queryByRole('button', { name: /on a mannequin/ })).toBeNull();
    });

    it('says why there is no picture, on the outfit it is about', async () => {
      const failing = { status: 422, body: { error: 'Add a color to Wool Trousers.' } };
      stubServer({ ...withPictures([]), 'POST /api/outfits/picture': failing });
      renderPage();
      await generate();
      await userEvent.click((await drawButtons())[1]);

      const [, second] = screen.getAllByRole('article');
      expect((await within(second).findByRole('alert')).textContent).toBe('Add a color to Wool Trousers.');
      expect((await drawButtons())[1].disabled).toBe(false);
    });

    it("stops when today's pictures are used up", async () => {
      stubServer(withPictures([], 0));
      renderPage();
      await generate();

      await screen.findByText('No new pictures left today');
      expect((await drawButtons()).map(button => button.disabled)).toEqual([true, true]);
      expect(screen.queryByRole('button', { name: 'See them all on a mannequin' })).toBeNull();
    });

    it('offers no picture of an outfit with a piece that is gone', async () => {
      const outfits = [{ ...OUTFIT, items: ['Silk Blouse', 'Lost Hat'] }];
      stubServer({ ...withPictures([]), 'POST /api/outfits/generate': { body: { ...GENERATED, outfits } } });
      renderPage();
      await generate();

      await screen.findByText('Lost Hat');
      expect(screen.queryByRole('button', { name: 'See it on a mannequin' })).toBeNull();
    });
  });

  it('says so when items or saved outfits fail to load', async () => {
    stubServer({
      ...baseReplies(),
      'GET /api/items': { status: 500, body: {} },
      'GET /api/outfits/saved': { status: 500, body: {} },
    });
    renderPage();

    await screen.findByText(/couldn't load your wardrobe/);
    await openSaved();
    await screen.findByText(/couldn't load your saved outfits/);
  });

  describe('saved outfits', () => {
    const LONG_NAME = 'Peter Do Ribbed Merino Turtleneck With Side Slits';
    const withSaved = () => ({
      ...baseReplies(),
      'GET /api/items': {
        body: [
          wardrobeItem('1', 'Chelsea Boots', 'Shoes', { colors: ['brown'] }),
          wardrobeItem('2', LONG_NAME, 'Tops'),
          wardrobeItem('3', 'Silk Dress', 'Dresses'),
        ],
      },
      'GET /api/outfits/saved': {
        body: [
          { id: 'a', itemIds: ['1', '2'], itemTitles: ['Boots', 'Knit'], createdAt: '2026-01-01', prompt: 'Dinner' },
          { id: 'b', itemTitles: ['- silk dress', 'Lost Hat'], createdAt: '2026-01-02' },
        ],
      },
    });
    const outfitCards = () => screen.queryAllByRole('article');
    const openOutfit = async (index: number) => {
      await waitFor(() => expect(outfitCards()).toHaveLength(2));
      await userEvent.click(within(outfitCards()[index]).getByRole('button'));
      return screen.getByRole('dialog', { name: 'Saved outfit' });
    };
    const pieceNames = (dialog: HTMLElement) => within(dialog).getAllByRole('listitem').map(piece => piece.textContent);

    it('shows whole names, tops before shoes', async () => {
      stubServer(withSaved());
      renderPage();
      await openSaved();

      expect(pieceNames(await openOutfit(0))).toEqual([`Example${LONG_NAME}`, 'ExampleChelsea Boots']);
    });

    it("shows what was asked for, the user's note and the stylist's advice", async () => {
      const replies = withSaved();
      const advice = { justification: 'Warm and polished.', stylingSuggestions: ['Push up the sleeves.'] };
      Object.assign(replies['GET /api/outfits/saved'].body[0], { ...advice, notes: 'Good with the belt' });
      stubServer(replies);
      renderPage();
      await openSaved();

      const dialog = within(await openOutfit(0));
      dialog.getByText('Dinner');
      dialog.getByText('Good with the belt');
      dialog.getByText('Warm and polished.');
      dialog.getByText('Push up the sleeves.');
    });

    it('says which piece was deleted since', async () => {
      stubServer(withSaved());
      renderPage();
      await openSaved();

      expect(pieceNames(await openOutfit(1))).toEqual(['ExampleSilk Dress', 'No longer in your wardrobeLost Hat']);
    });

    it('still shows a piece that was deleted since, and marks it', async () => {
      const replies = withSaved();
      const deletedItems = [wardrobeItem('9', 'Old Trench', 'Outerwear')];
      Object.assign(replies['GET /api/outfits/saved'].body[0], { itemIds: ['2', '9'], itemTitles: ['Knit', 'Trench'], deletedItems });
      stubServer(replies);
      renderPage();
      await openSaved();

      const dialog = await openOutfit(0);
      expect(pieceNames(dialog)).toEqual(['ExampleOld Trench (deleted)', `Example${LONG_NAME}`]);
      expect(within(dialog).queryByRole('button', { name: 'Visualize' })).toBeNull();
      const card = within(outfitCards()[0]);
      card.getByRole('img', { name: 'Old Trench' });
      expect(card.getAllByText('Deleted')).toHaveLength(1);
    });

    it('shows the saved picture of an outfit, without asking for a new one', async () => {
      const replies = withSaved();
      Object.assign(replies['GET /api/outfits/saved'].body[0], { pictureUrl: '/uploads/a.webp' });
      const fetchMock = stubServer(replies);
      renderPage();
      await openSaved();

      const picture = await screen.findByRole<HTMLImageElement>('img', { name: 'The outfit, drawn by AI' });
      expect(picture.src).toBe('http://api.test/uploads/a.webp');
      within(await openOutfit(0)).getByRole('button', { name: 'Open picture' });
      expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/api/outfits/picture'))).toBe(false);
    });

    it('counts the pieces that do not fit on the card, and shows them all in the dialog', async () => {
      const replies = withSaved();
      const itemTitles = Array.from({ length: 11 }, (_, index) => `Piece ${index + 1}`);
      replies['GET /api/outfits/saved'].body[0] = { id: 'a', itemTitles, createdAt: '2026-01-01' };
      stubServer(replies);
      renderPage();
      await openSaved();

      const dialog = await openOutfit(0);
      expect(pieceNames(dialog)).toHaveLength(11);
      const [card] = outfitCards();
      expect(within(card).getAllByText('Deleted')).toHaveLength(7);
      within(card).getByText('+4');
    });

    it('offers to create outfits when none are saved', async () => {
      stubServer({ ...withSaved(), 'GET /api/outfits/saved': { body: [] } });
      renderPage();
      await openSaved();

      await screen.findByRole('heading', { name: 'No saved outfits yet' });
      await userEvent.click(screen.getByRole('link', { name: 'Create outfits' }));
      await screen.findByLabelText("What's it for?");
    });

    it('finds outfits by the details of an item or by what was asked for', async () => {
      const replies = withSaved();
      const others = ['c', 'd', 'e', 'f', 'g'].map(id => ({ id, itemTitles: ['Lost Hat'], createdAt: '2026-01-03' }));
      replies['GET /api/outfits/saved'].body.push(...others);
      stubServer(replies);
      renderPage();
      await openSaved();
      const search = await screen.findByRole('searchbox');

      await userEvent.type(search, 'brown');
      expect(outfitCards()).toHaveLength(1);
      await userEvent.clear(search);
      await userEvent.type(search, 'dinner turtleneck');
      expect(outfitCards()).toHaveLength(1);
      await userEvent.clear(search);
      await userEvent.type(search, 'umbrella');
      screen.getByText('No saved outfit matches this search.');
    });

    it('removes a deleted outfit, and says so when deleting fails', async () => {
      vi.stubGlobal('confirm', () => true);
      const replies: Parameters<typeof stubServer>[0] = {
        ...withSaved(),
        'DELETE /api/outfits/saved/a': { status: 500, body: {} },
      };
      stubServer(replies);
      renderPage();
      await openSaved();
      const dialog = await openOutfit(0);
      await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
      await screen.findByText(/couldn't delete this outfit/);

      replies['DELETE /api/outfits/saved/a'] = { body: {} };
      await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

      await screen.findByRole('link', { name: 'Saved (1)' });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(outfitCards()).toHaveLength(1);
    });

    describe('by how dressy they are', () => {
      const piece = (id: string, category: string, details: object) =>
        wardrobeItem(id, id, category, { comfort: 'few-hours', warmth: 'lightweight', ...details });
      const wardrobe = [
        piece('Tee', 'Tops', { formalities: ['casual'] }),
        piece('Joggers', 'Bottoms', { formalities: ['casual'], subCategory: 'Joggers' }),
        piece('Sneakers', 'Shoes', { formalities: ['casual'] }),
        piece('Lace top', 'Tops', { formalities: ['evening'] }),
        piece('Slit skirt', 'Bottoms', { formalities: ['evening'], subCategory: 'Skirt' }),
        piece('Heels', 'Shoes', { formalities: ['evening'], comfort: 'few-minutes' }),
        piece('Coat', 'Outerwear', { formalities: ['smart-casual'], warmth: 'warm' }),
        piece('Gown bag', 'Bags', { formalities: ['formal'] }),
      ];
      const savedOutfit = (id: string, itemIds: string[], details = {}) =>
        ({ id, itemIds, itemTitles: itemIds, prompt: id, createdAt: '2026-01-01', ...details });
      const openWith = async (outfits: object[], replies = {}) => {
        const fetchMock = stubServer({
          ...baseReplies(),
          'GET /api/items': { body: wardrobe },
          'GET /api/weather': { body: { weather: { city: 'Oslo', feelsLike: 40 } } },
          'GET /api/outfits/saved': { body: outfits },
          ...replies,
        });
        renderPage();
        await openSaved();
        await waitFor(() => expect(outfitCards().length).toBeGreaterThan(0));
        return fetchMock;
      };
      const row = (name: string) => within(screen.getByRole('region', { name }));
      const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
      const OUTFITS = [
        savedOutfit('Errands', ['Tee', 'Joggers', 'Sneakers', 'Gown bag']),
        savedOutfit('Walk in the cold', ['Tee', 'Joggers', 'Sneakers', 'Coat']),
        savedOutfit('Mixed', ['Tee', 'Slit skirt', 'Sneakers', 'Coat', 'Lace top']),
        ...['Club', 'Party', 'Concert', 'Opera'].map(id => savedOutfit(id, ['Lace top', 'Slit skirt', 'Heels'])),
      ];

      it('gives each level a row, and opens one of them', async () => {
        await openWith(OUTFITS);
        row('Casual').getByText('Errands');
        row('Dressy casual').getByText('Mixed');
        row('Dressed up').getByText('Club');

        await press('See all 2 in Casual');
        expect(outfitCards()).toHaveLength(2);
        await press('Dressed up 4');
        expect(outfitCards()).toHaveLength(4);
        await press('All 7');
        expect(outfitCards()).toHaveLength(7);
      });

      it('goes by the formality that was asked for before the clothes', async () => {
        const prompt = 'Dinner. Formality: formal (dressed up, like for a wedding). Temperature: 50°F';
        await openWith([...OUTFITS, savedOutfit('asked', ['Tee', 'Joggers', 'Sneakers'], { prompt })]);
        row('Dressed up').getByText('Dinner. Formal. 50°F');
      });

      it('keeps outfits apart when nothing says how dressy they are', async () => {
        await openWith([...OUTFITS, savedOutfit('Bag only', ['Gown bag'])]);
        row('Other').getByText('Bag only');
      });

      it('narrows them down by weather, comfort and bottoms', async () => {
        await openWith(OUTFITS);
        await press('For 40°F in Oslo');
        screen.getByText('2 outfits');
        expect(screen.queryByText('Errands')).toBeNull();

        await userEvent.selectOptions(screen.getByLabelText('Bottoms'), 'Skirt');
        screen.getByText('1 outfit');
        screen.getByText('Mixed');

        await press('Clear filters');
        await press('Comfortable for hours');
        expect(screen.queryByText('Club')).toBeNull();
        expect(outfitCards()).toHaveLength(3);
      });

      it('shows one level without rows', async () => {
        await openWith(OUTFITS.map(({ id }) => savedOutfit(id, ['Tee', 'Joggers', 'Sneakers'])));
        expect(screen.queryByRole('region', { name: 'Casual' })).toBeNull();
        screen.getByRole('searchbox');
        expect(outfitCards()).toHaveLength(7);
      });

      it('shows a few outfits without rows, search or filters', async () => {
        await openWith(OUTFITS.slice(0, 6));
        expect(outfitCards()).toHaveLength(6);
        expect(screen.queryByRole('region', { name: 'Casual' })).toBeNull();
        expect(screen.queryByRole('searchbox')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Comfortable for hours' })).toBeNull();
      });

      it('drops the filters when a delete leaves only a few outfits', async () => {
        vi.stubGlobal('confirm', () => true);
        await openWith(OUTFITS, { 'DELETE /api/outfits/saved/Club': { body: {} } });
        await press('Dressed up 4');
        await userEvent.click(within(outfitCards()[0]).getByRole('button'));
        await press('Delete');
        await waitFor(() => expect(outfitCards()).toHaveLength(6));
      });
    });
  });
});

describe('the Grade tab', () => {
  const openGrade = () =>
    render(
      <MemoryRouter initialEntries={['/outfits?tab=grade']}>
        <OutfitsPage apiUrl="http://api.test" />
      </MemoryRouter>,
      { wrapper: ServerData }
    );
  afterEach(() => {
    currentUser.canGrade = false;
  });

  it('is there for someone who can grade', async () => {
    currentUser.canGrade = true;
    stubServer({ ...baseReplies(), 'GET /api/past-outfits': { body: [] } });
    openGrade();
    expect(await screen.findByText('Nothing to grade yet')).toBeTruthy();
  });

  it('is hidden from everyone else, also when they open its address', async () => {
    const fetchMock = stubServer(baseReplies());
    openGrade();
    expect(await screen.findByRole('button', { name: 'Make 5 outfits' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Grade' })).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/api/past-outfits'))).toBe(false);
  });
});
