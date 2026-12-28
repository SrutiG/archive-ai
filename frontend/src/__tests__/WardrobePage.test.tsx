import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WardrobePage from '../pages/WardrobePage';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

afterEach(cleanup);

const renderPage = () => render(<WardrobePage apiUrl="http://api.test" />, { wrapper: ServerData });

describe('WardrobePage', () => {
  it('says the items are safe when they fail to load, and can try again', async () => {
    const replies: Parameters<typeof stubServer>[0] = { 'GET /api/items': { status: 500, body: {} } };
    stubServer(replies);
    renderPage();

    await screen.findByText(/Your items are safe/);
    expect(screen.queryByText(/Start with one photo/)).toBeNull();

    replies['GET /api/items'] = { body: [wardrobeItem('1', 'Silk Blouse', 'Tops')] };
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await screen.findByText('Silk Blouse');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('still invites a new user to add a first item', async () => {
    stubServer({ 'GET /api/items': { body: [] } });
    renderPage();

    await screen.findByText('Start with one photo');
    expect(screen.queryByRole('button', { name: /^Improve your wardrobe/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Add your first pieces' }));
    screen.getByRole('dialog', { name: 'Add clothes' });
  });

  it('shows the wardrobe at once when the user comes back to it', async () => {
    const fetchMock = stubServer({ 'GET /api/items': { body: [wardrobeItem('1', 'Silk Blouse', 'Tops')] } });
    const app = (page: React.ReactNode) => <ServerData>{page}</ServerData>;
    const { rerender } = render(app(<WardrobePage apiUrl="http://api.test" />));
    await screen.findByText('Silk Blouse');

    rerender(app(<p>Another page</p>));
    rerender(app(<WardrobePage apiUrl="http://api.test" />));

    screen.getByText('Silk Blouse');
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/items'))).toHaveLength(1);
  });

  it('asks for the details that a new bag still misses', async () => {
    const bag = wardrobeItem('9', 'Everlane Sling Bag', 'Bags', { colors: ['black'], likelyFabrics: ['nylon', 'synthetic'] });
    const fetchMock = stubServer({
      'GET /api/items': { body: [] },
      'GET /api/categories': { body: ['Bags'] }, 'GET /api/subcategories': { body: {} }, 'POST /api/items': { body: bag },
      'PUT /api/items/9': { body: {} },
    });
    renderPage();
    await screen.findByText(/Start with one photo/);
    await userEvent.click(screen.getByRole('button', { name: '+ Add clothes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fill in a form instead' }));
    await userEvent.type(screen.getByLabelText('Item Title *'), 'black everlane sling bag');
    await userEvent.selectOptions(screen.getByLabelText('Category *'), await screen.findByRole('option', { name: 'Bags' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add Item' }));

    await screen.findByText('Everlane Sling Bag is probably made of nylon and synthetic material. Is that right?');
    await userEvent.click(screen.getByRole('button', { name: 'Yes' }));
    await screen.findByText("What's the size of Everlane Sling Bag?");
    await userEvent.click(screen.getByRole('button', { name: 'Small' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Missing details' })).toBeNull());
    const saved = fetchMock.mock.calls
      .filter(([, options]) => options?.method === 'PUT')
      .map(([, options]) => JSON.parse(String(options?.body)));
    expect(saved).toEqual([{ fabrics: ['nylon', 'synthetic'] }, { measurements: { size: 'Small' } }]);
  });

  describe('with a guess at the material', () => {
    const dress = wardrobeItem('1', 'Black Dress', 'Dresses', { subCategory: 'Dresses', colors: ['black'], warmth: 'medium', formalities: ['casual'], comfort: 'all-day' });
    const openQuestion = async (item = dress, guess = ['cotton']) => {
      const fetchMock = stubServer({
        'GET /api/items': { body: [item] },
        'POST /api/items/likely-fabrics': { body: { 1: guess } },
        'PUT /api/items/1': { body: {} },
      });
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: /^Improve your wardrobe/ }));
      await userEvent.click(await screen.findByRole('button', { name: 'Answer 1 quick question' }));
      const savedAnswer = () => JSON.parse(String(fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')?.[1]?.body));
      return { savedAnswer };
    };

    it('lets the user turn the guess into a blend', async () => {
      const { savedAnswer } = await openQuestion();
      await userEvent.click(screen.getByRole('button', { name: 'Change it' }));
      await userEvent.type(screen.getByRole('combobox', { name: 'Materials' }), 'lin{Enter}');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText('1 more complete');
      expect(savedAnswer()).toEqual({ fabrics: ['cotton', 'linen'] });
    });

    it('offers materials to tap for a scarf', async () => {
      const scarf = wardrobeItem('1', 'Black Scarf', 'Accessories', { subCategory: 'Scarf', colors: ['black'], warmth: 'warm', comfort: 'all-day' });
      const { savedAnswer } = await openQuestion(scarf, ['wool']);
      await userEvent.click(screen.getByRole('button', { name: 'Change it' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Fleece' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText('1 more complete');
      expect(savedAnswer()).toEqual({ fabrics: ['wool', 'fleece'] });
    });

    it('asks about jewelry in words that fit jewelry', async () => {
      const ring = wardrobeItem('1', 'Silver Ring', 'Jewelry', { colors: ['silver'], likelyFabrics: ['synthetic'] });
      const { savedAnswer } = await openQuestion(ring, ['metal']);
      screen.getByText('Silver Ring is probably made of metal. Is that right?');
      await userEvent.click(screen.getByRole('button', { name: 'Change it' }));
      expect(screen.queryByRole('checkbox', { name: 'Synthetic' })).toBeNull();
      await userEvent.click(screen.getByRole('checkbox', { name: 'Cord or rope' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Beads' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Metal, not sure which' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText('1 more complete');
      expect(savedAnswer()).toEqual({ fabrics: ['cord', 'beads'] });
    });

    it('stops asking when the user is not sure', async () => {
      const { savedAnswer } = await openQuestion();
      await userEvent.click(screen.getByRole('button', { name: 'Not sure' }));

      await screen.findByText('1 more complete');
      await userEvent.click(screen.getByRole('button', { name: 'Done for now' }));
      expect(screen.queryByRole('button', { name: /quick question/ })).toBeNull();
      expect(savedAnswer()).toEqual({ likelyFabrics: [] });
    });
  });

  it('asks nothing about a new item that has everything', async () => {
    const boots = wardrobeItem('9', 'Chelsea Boots', 'Shoes', {
      colors: ['black'], fabrics: ['leather'], warmth: 'medium', formalities: ['casual'], comfort: 'all-day',
    });
    stubServer({ 'GET /api/items': { body: [] }, 'GET /api/categories': { body: ['Shoes'] }, 'GET /api/subcategories': { body: {} }, 'POST /api/items': { body: boots } });
    renderPage();
    await screen.findByText(/Start with one photo/);
    await userEvent.click(screen.getByRole('button', { name: '+ Add clothes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fill in a form instead' }));
    await userEvent.type(screen.getByLabelText('Item Title *'), 'black leather chelsea boots');
    await userEvent.selectOptions(screen.getByLabelText('Category *'), await screen.findByRole('option', { name: 'Shoes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add Item' }));

    await screen.findByRole('button', { name: 'Edit Chelsea Boots' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('labels only the pictures that are not of the item itself', async () => {
    stubServer({
      'GET /api/items': {
        body: [
          wardrobeItem('1', 'Silk Blouse', 'Tops', { imageUrl: 'https://shop.example/blouse.jpg' }),
          wardrobeItem('2', 'Brown Sandals', 'Shoes'),
        ],
      },
    });
    renderPage();

    const label = await screen.findByText('Example photo');
    expect(label.closest('[data-item-id]')?.getAttribute('data-item-id')).toBe('2');
  });

  describe('with many shoes', () => {
    const boots = Array.from({ length: 9 }, (_, index) =>
      wardrobeItem(`b${index}`, `Boots ${index}`, 'Shoes', { subCategory: 'Boots', brand: 'Guidi', colors: ['black'] })
    );
    const clogs = wardrobeItem('c', 'Clogs', 'Shoes', { brand: 'Trippen', colors: ['brown', 'black'] });
    const heels = wardrobeItem('h', 'Heels', 'Shoes', { subCategory: 'Heels', brand: 'By Far', colors: ['red'] });
    const blouse = wardrobeItem('t', 'Silk Blouse', 'Tops', { brand: 'Guidi' });

    const openWardrobe = async () => {
      stubServer({ 'GET /api/items': { body: [clogs, heels, ...boots, blouse] } });
      renderPage();
      await screen.findByText('12 pieces');
    };
    const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
    const labelsIn = (group: string) =>
      within(screen.getByRole('group', { name: group })).getAllByRole('button').map(button => button.textContent);
    const shownCount = () => screen.queryAllByRole('button', { name: /^Edit / }).length;

    it('shows one short row for each category, and all of it on request', async () => {
      await openWardrobe();
      expect(labelsIn('Category')).toEqual(['All 12', 'Tops 1', 'Shoes 11']);
      const row = within(screen.getByRole('region', { name: 'Shoes' }));
      expect(row.getAllByRole('button', { name: /^Edit / })).toHaveLength(8);
      row.getByRole('button', { name: '+3 more' });
      expect(screen.queryByRole('button', { name: /See all .* Tops/ })).toBeNull();

      await click('See all 11 in Shoes');
      expect(shownCount()).toBe(11);
      expect(document.activeElement?.textContent).toBe('Shoes 11');

      await click('All 12');
      expect(shownCount()).toBe(9);
    });

    it('narrows a category down by subcategory, brand and color', async () => {
      await openWardrobe();
      await click('Shoes 11');
      expect(labelsIn('Subcategory')).toEqual(['All 11', 'Boots 9', 'Heels 1', 'Other 1']);

      await click('Boots 9');
      expect(shownCount()).toBe(9);
      await click('Clear filters');

      await userEvent.selectOptions(screen.getByLabelText('Color'), 'Black (10)');
      expect(shownCount()).toBe(10);
      await userEvent.selectOptions(screen.getByLabelText('Brand'), 'Trippen (1)');
      expect(screen.getByRole('status').textContent).toBe('1 piece');
      screen.getByRole('button', { name: 'Edit Clogs' });

      await click('Tops 1');
      expect(shownCount()).toBe(1);
    });

    it('groups what a search finds by category', async () => {
      await openWardrobe();
      await userEvent.type(screen.getByRole('searchbox'), 'guidi');
      expect(labelsIn('Category')).toEqual(['All 10', 'Tops 1', 'Shoes 9']);
      expect(screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)).toEqual(['Tops', 'Shoes']);
      expect(shownCount()).toBe(10);
    });

    it('folds the prompts into one line, and hides it while the user looks for something', async () => {
      await openWardrobe();
      const fold = screen.getByRole('button', { name: /^Improve your wardrobe · 2 quick things/ });
      expect(screen.queryByRole('button', { name: /quick questions$/ })).toBeNull();
      await userEvent.click(fold);
      screen.getByRole('button', { name: /quick questions$/ });
      screen.getByRole('button', { name: 'Find photos of 12 pieces' });

      await click('Shoes 11');
      expect(screen.queryByRole('button', { name: /^Improve/ })).toBeNull();
    });
  });

  describe('with a few items', () => {
    const blouse = wardrobeItem('1', 'Silk Blouse', 'Tops', { colors: ['ivory'], brand: 'Equipment' });
    const sandals = wardrobeItem('2', 'Brown Sandals', 'Shoes');
    const boots = wardrobeItem('3', 'Chelsea Boots', 'Shoes', { colors: ['brown'] });

    const openWardrobe = async (replies: Parameters<typeof stubServer>[0] = {}) => {
      const fetchMock = stubServer({
        'GET /api/items': { body: [blouse, sandals, boots] },
        'GET /api/categories': { body: ['Tops', 'Shoes'] },
        'GET /api/subcategories': { body: {} },
        ...replies,
      });
      renderPage();
      await screen.findByText('3 pieces');
      return fetchMock;
    };
    const shownTitles = () => screen.queryAllByRole('button', { name: /^Edit / }).map(card => card.getAttribute('aria-label'));
    const openItem = (title: string) => userEvent.click(screen.getByRole('button', { name: `Edit ${title}` }));

    it('finds items by words in their name, brand or color', async () => {
      await openWardrobe();
      const search = screen.getByRole('searchbox');

      await userEvent.type(search, 'BROWN');
      expect(shownTitles()).toEqual(['Edit Brown Sandals', 'Edit Chelsea Boots']);
      expect(screen.getByRole('status').textContent).toBe('2 pieces');

      await userEvent.clear(search);
      await userEvent.type(search, 'blouse equipment');
      expect(shownTitles()).toEqual(['Edit Silk Blouse']);
    });

    it('filters by category, and offers a way back when nothing matches', async () => {
      await openWardrobe();

      await userEvent.click(screen.getByRole('button', { name: 'Shoes 2' }));
      expect(shownTitles()).toEqual(['Edit Brown Sandals', 'Edit Chelsea Boots']);

      await userEvent.type(screen.getByRole('searchbox'), 'silk');
      expect(shownTitles()).toEqual([]);

      await userEvent.click(screen.getByRole('button', { name: 'Show everything' }));
      expect(shownTitles()).toHaveLength(3);
    });

    it('saves an edit without reloading or clearing the search', async () => {
      const fetchMock = await openWardrobe({ 'PUT /api/items/2': { body: { ...sandals, title: 'Tan Sandals' } } });
      await userEvent.type(screen.getByRole('searchbox'), 'sandals');
      await openItem('Brown Sandals');
      const title = screen.getByLabelText('Item Title *');
      await userEvent.clear(title);
      await userEvent.type(title, 'Tan Sandals');
      await userEvent.click(screen.getByRole('button', { name: 'Update Item' }));

      await screen.findByRole('button', { name: 'Edit Tan Sandals' });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(shownTitles()).toEqual(['Edit Tan Sandals']);
      expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/items'))).toHaveLength(1);
    });

    it('saves how warm and how sheer an item is', async () => {
      const fetchMock = await openWardrobe({ 'PUT /api/items/1': { body: blouse } });
      await openItem('Silk Blouse');
      await userEvent.click(screen.getByRole('button', { name: /More details/ }));
      const choose = async (label: string, option: string) => {
        const field = screen.getByText(label, { selector: '.attribute-group-title' }).closest('.attribute-autocomplete') as HTMLElement;
        await userEvent.click(within(field).getByRole('combobox'));
        await userEvent.click(within(field).getByText(option));
      };
      await choose('Warmth', 'Lightweight');
      await choose('Sheerness', 'Semi Sheer');
      await userEvent.click(screen.getByRole('button', { name: 'Update Item' }));

      await waitFor(() => {
        const [, sent] = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
        const form = sent!.body as FormData;
        expect([form.get('warmth'), form.get('sheerness')]).toEqual(['lightweight', 'semi-sheer']);
      });
    });

    it('asks before discarding changes, but not when there are none', async () => {
      const confirm = vi.fn(() => false);
      vi.stubGlobal('confirm', confirm);
      await openWardrobe();
      await openItem('Silk Blouse');
      await userEvent.type(screen.getByLabelText('Item Title *'), ' II');
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(confirm).toHaveBeenCalledTimes(1);
      screen.getByRole('dialog');

      await userEvent.type(screen.getByLabelText('Item Title *'), '{Backspace}{Backspace}{Backspace}');
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(confirm).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it.each([
      ['the close button', () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
      ['a press outside', () => userEvent.click(screen.getByRole('dialog'))],
    ])('closes an item with %s, and asks first when there are changes', async (_, close) => {
      const confirm = vi.fn(() => false);
      vi.stubGlobal('confirm', confirm);
      await openWardrobe();
      await openItem('Silk Blouse');
      await userEvent.type(screen.getByLabelText('Item Title *'), ' II');
      await close();
      screen.getByRole('dialog');

      confirm.mockReturnValue(true);
      await close();
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('dialog')).toBeNull();

      await openItem('Silk Blouse');
      await close();
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('deletes an item from inside it, and says so when that fails', async () => {
      vi.stubGlobal('confirm', () => true);
      await openWardrobe({ 'DELETE /api/items/1': { status: 500, body: {} } });
      await openItem('Silk Blouse');
      await userEvent.click(screen.getByRole('button', { name: 'Delete item' }));
      await screen.findByText(/couldn't delete this item/);

      cleanup();
      await openWardrobe({ 'DELETE /api/items/1': { body: {} } });
      await openItem('Silk Blouse');
      await userEvent.click(screen.getByRole('button', { name: 'Delete item' }));

      await waitFor(() => expect(shownTitles()).toEqual(['Edit Brown Sandals', 'Edit Chelsea Boots']));
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
