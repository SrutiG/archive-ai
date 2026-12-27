import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OutfitsPage from '../pages/OutfitsPage';
import { forgetGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

const OUTFIT = { items: ['Silk Blouse', 'Wool Trousers'], justification: 'Sharp and simple.', stylingSuggestions: [] };
const GENERATED = { outfits: [OUTFIT], clicksUsed: 1, maxClicks: 10 };

const baseReplies = (): Parameters<typeof stubServer>[0] => ({
  'GET /api/items': { body: [wardrobeItem('1', 'Silk Blouse', 'Tops'), wardrobeItem('2', 'Wool Trousers', 'Bottoms')] },
  'GET /api/outfits/saved': { body: [] },
  'GET /api/outfits/feedback': { body: [] },
  'GET /api/outfits/status': { body: { clicksUsed: 0, maxClicks: 10, remaining: 10 } },
  'POST /api/outfits/generate': { body: GENERATED },
  'POST /api/outfits/save': { body: {} },
});

const renderPage = () => render(<OutfitsPage apiUrl="http://api.test" />);
const generate = async () => userEvent.click(await screen.findByRole('button', { name: 'Generate 5 Outfits' }));

beforeEach(() => localStorage.clear());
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

  it('saves an outfit with the request it was made for, then takes it off the list', async () => {
    const fetchMock = stubServer(baseReplies());
    const page = renderPage();
    await userEvent.type(await screen.findByLabelText(/Additional Context/), 'Dinner');
    await generate();
    await screen.findByText('Sharp and simple.');
    page.unmount();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /Save/ }));

    await waitFor(() => expect(screen.queryByText('Sharp and simple.')).toBeNull());
    const saveCall = fetchMock.mock.calls.find(([url]) => url.endsWith('/api/outfits/save'));
    expect(JSON.parse(String(saveCall?.[1]?.body))).toMatchObject({ itemIds: ['1', '2'], prompt: 'Dinner' });
  });

  it('forgets generated outfits on sign-out', async () => {
    stubServer(baseReplies());
    const page = renderPage();
    await generate();
    await screen.findByText('Sharp and simple.');
    page.unmount();

    forgetGeneratedOutfits('user-1');
    renderPage();

    await screen.findByRole('button', { name: 'Generate 5 Outfits' });
    expect(screen.queryByText('Sharp and simple.')).toBeNull();
  });

  it('says so when items or saved outfits fail to load', async () => {
    stubServer({
      ...baseReplies(),
      'GET /api/items': { status: 500, body: {} },
      'GET /api/outfits/saved': { status: 500, body: {} },
    });
    renderPage();

    await screen.findByText(/couldn't load your wardrobe/);
    await screen.findByText(/couldn't load your saved outfits/);
  });
});
