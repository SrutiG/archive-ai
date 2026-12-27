import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import OutfitsPage from '../pages/OutfitsPage';
import { forgetGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import ServerData from '../components/ServerData';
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

const renderPage = () =>
  render(
    <MemoryRouter>
      <OutfitsPage apiUrl="http://api.test" />
    </MemoryRouter>,
    { wrapper: ServerData }
  );
const openSaved = async () => userEvent.click(await screen.findByRole('link', { name: /^Saved/ }));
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

    await userEvent.click(await screen.findByRole('button', { name: /💾 Save/ }));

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
    const shownPieces = () => screen.queryAllByRole('article').map(card =>
      within(card).getAllByRole('listitem').map(piece => piece.textContent)
    );

    it('shows whole names, tops before shoes, and what was deleted since', async () => {
      stubServer(withSaved());
      renderPage();
      await openSaved();

      await screen.findByText(LONG_NAME);
      expect(shownPieces()).toEqual([
        [`Example${LONG_NAME}`, 'ExampleChelsea Boots'],
        ['ExampleSilk Dress', 'No longer in your wardrobeLost Hat'],
      ]);
    });

    it('finds outfits by the details of an item or by what was asked for', async () => {
      stubServer(withSaved());
      renderPage();
      await openSaved();
      const search = await screen.findByRole('searchbox');

      await userEvent.type(search, 'brown');
      expect(shownPieces()).toHaveLength(1);
      await userEvent.clear(search);
      await userEvent.type(search, 'dinner turtleneck');
      expect(shownPieces()).toHaveLength(1);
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
      await userEvent.click((await screen.findAllByRole('button', { name: 'Delete' }))[0]);
      await screen.findByText(/couldn't delete this outfit/);

      replies['DELETE /api/outfits/saved/a'] = { body: {} };
      await userEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);

      await screen.findByRole('link', { name: 'Saved (1)' });
      expect(shownPieces()).toHaveLength(1);
    });
  });
});
