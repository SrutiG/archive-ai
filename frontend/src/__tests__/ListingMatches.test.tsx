import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WardrobePage from '../pages/WardrobePage';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

afterEach(cleanup);

const SEARCH = 'POST /api/listing-matches/search';
const items = ['1', '2', '3', '4'].map(id => wardrobeItem(id, `Blouse ${id}`, 'Tops'));
const match = (itemId: string) => ({
  itemId,
  listing: {
    title: `Listing ${itemId}`,
    brand: 'Equipment',
    imageUrl: `https://shop.example/${itemId}.jpg`,
    productUrl: `https://shop.example/${itemId}`,
  },
});

const openWardrobe = (replies: Parameters<typeof stubServer>[0]) => {
  replies['GET /api/items'] = { body: items };
  const fetchMock = stubServer(replies);
  render(<WardrobePage apiUrl="http://api.test" />);
  const countSearches = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/search')).length;
  return { fetchMock, countSearches };
};
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

describe('Is this your item?', () => {
  it('shows what a yes filled in, and the new photo', async () => {
    const { fetchMock, countSearches } = openWardrobe({
      'GET /api/listing-matches': { body: [match('2')] },
      'POST /api/listing-matches/2': {
        body: { item: { ...items[1], imageUrl: 'https://shop.example/2.jpg' }, filled: ['imageUrl', 'fabrics'] },
      },
    });
    await screen.findByRole('heading', { name: 'Is this your Blouse 2?' });
    expect(screen.getByRole('link', { name: 'See it in the shop' }).getAttribute('href')).toBe('https://shop.example/2');

    await click('Yes');

    await screen.findByText('Added to Blouse 2: photo, fabrics.');
    expect(document.querySelector('[data-item-id="2"] img')?.getAttribute('src')).toBe('https://shop.example/2.jpg');
    const sent = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/listing-matches/2'));
    expect(JSON.parse(String(sent?.[1]?.body))).toEqual({ isMatch: true });
    expect(countSearches()).toBe(0);
  });

  it('sends a no, then asks about the next item', async () => {
    const { fetchMock } = openWardrobe({
      'GET /api/listing-matches': { body: [match('1'), match('2')] },
      'POST /api/listing-matches/1': { body: { item: items[0], filled: [] } },
    });

    await click('No');

    await screen.findByRole('heading', { name: 'Is this your Blouse 2?' });
    const sent = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/listing-matches/1'));
    expect(JSON.parse(String(sent?.[1]?.body))).toEqual({ isMatch: false });
  });

  it('searches only when asked, and looks ahead once answers run low', async () => {
    const replies: Parameters<typeof stubServer>[0] = {
      'GET /api/listing-matches': { body: [] },
      [SEARCH]: { body: { matches: [match('1'), match('2'), match('3')], itemsLeft: 1 } },
      'POST /api/listing-matches/1': { body: { item: items[0], filled: [] } },
      'POST /api/listing-matches/2': { body: { item: items[1], filled: [] } },
    };
    const { countSearches } = openWardrobe(replies);
    await screen.findByRole('button', { name: 'Find my items' });
    expect(countSearches()).toBe(0);

    await click('Find my items');
    await click('No');
    await screen.findByRole('heading', { name: 'Is this your Blouse 2?' });
    expect(countSearches()).toBe(1);

    replies[SEARCH] = { body: { matches: [match('3'), match('4')], itemsLeft: 0 } };
    await click('No');
    await screen.findByText('1 more to check');
    expect(countSearches()).toBe(2);
  });

  it('stops after a search that found nothing, and says how many items are left', async () => {
    const { countSearches } = openWardrobe({
      'GET /api/listing-matches': { body: [] },
      [SEARCH]: { body: { matches: [], itemsLeft: 1 } },
    });

    await click('Find my items');

    await screen.findByText(/1 item is left to look for/);
    expect(countSearches()).toBe(1);
  });

  it('joins a search that is still running after leaving the page', async () => {
    let finishSearch: (response: Response) => void = () => {};
    const { countSearches } = openWardrobe({
      'GET /api/listing-matches': { body: [] },
      [SEARCH]: new Promise<Response>(resolve => { finishSearch = resolve; }),
    });
    await click('Find my items');
    await screen.findByText(/Looking for your items/);

    cleanup();
    render(<WardrobePage apiUrl="http://api.test" />);
    await screen.findByText(/Looking for your items/);
    finishSearch(new Response(JSON.stringify({ matches: [match('4')], itemsLeft: 0 })));

    await screen.findByRole('heading', { name: 'Is this your Blouse 4?' });
    expect(countSearches()).toBe(1);
  });

  it('keeps the question when an answer cannot be saved, and drops one answered elsewhere', async () => {
    const replies: Parameters<typeof stubServer>[0] = {
      'GET /api/listing-matches': { body: [match('1')] },
      'POST /api/listing-matches/1': { status: 500, body: {} },
    };
    openWardrobe(replies);
    await click('Yes');
    await screen.findByText(/couldn't save your answer/);
    screen.getByRole('heading', { name: 'Is this your Blouse 1?' });

    replies['POST /api/listing-matches/1'] = { status: 404, body: {} };
    await click('Yes');
    await waitFor(() => expect(screen.queryByRole('heading', { name: /Is this your/ })).toBeNull());
  });

  it('says so when a search fails, and hides everything if the listings cannot load', async () => {
    openWardrobe({ 'GET /api/listing-matches': { body: [] }, [SEARCH]: { status: 503, body: {} } });
    await click('Find my items');
    await screen.findByText(/couldn't look for your items/);
    cleanup();

    openWardrobe({});
    await screen.findByText('Your Wardrobe (4 items)');
    expect(screen.queryByRole('region', { name: 'Find your items in shops' })).toBeNull();
  });
});
