import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WardrobePage from '../pages/WardrobePage';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

afterEach(cleanup);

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

const openWardrobe = async (replies: Parameters<typeof stubServer>[0]) => {
  replies['GET /api/items'] = { body: items };
  const fetchMock = stubServer(replies);
  render(<WardrobePage apiUrl="http://api.test" />, { wrapper: ServerData });
  await userEvent.click(await screen.findByRole('button', { name: /^Improve your wardrobe/ }));
  return fetchMock;
};
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

const sentAnswer = (fetchMock: ReturnType<typeof stubServer>, itemId: string) => {
  const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith(`/listing-matches/${itemId}`));
  return JSON.parse(String(call?.[1]?.body));
};

describe('Is this your item?', () => {
  it('asks only after the button is pressed, then shows what a yes filled in and the new photo', async () => {
    const fetchMock = await openWardrobe({
      'GET /api/listing-matches': { body: [match('2')] },
      'POST /api/listing-matches/2': {
        body: { item: { ...items[1], imageUrl: 'https://shop.example/2.jpg' }, filled: ['imageUrl', 'fabrics'] },
      },
    });
    await screen.findByRole('button', { name: 'View your matches (1)' });
    expect(screen.queryByRole('heading', { name: /Is this your/ })).toBeNull();

    await click('View your matches (1)');
    screen.getByRole('heading', { name: 'Is this your Blouse 2?' });
    expect(screen.getByRole('link', { name: 'See it in the shop' }).getAttribute('href')).toBe('https://shop.example/2');
    await click('Yes');

    await screen.findByText('Added to Blouse 2: photo, fabrics.');
    expect(document.querySelector('[data-item-id="2"] img')?.getAttribute('src')).toBe('https://shop.example/2.jpg');
    expect(sentAnswer(fetchMock, '2')).toEqual({ isMatch: true });

    await click('Close your matches');
    expect(screen.queryByRole('button', { name: /View your matches/ })).toBeNull();
  });

  it('sends a no, then asks about the next item, and keeps the rest for later when closed', async () => {
    const fetchMock = await openWardrobe({
      'GET /api/listing-matches': { body: [match('1'), match('2')] },
      'POST /api/listing-matches/1': { body: { item: items[0], filled: [] } },
    });
    await click('View your matches (2)');

    await click('No');

    await screen.findByRole('heading', { name: 'Is this your Blouse 2?' });
    expect(sentAnswer(fetchMock, '1')).toEqual({ isMatch: false });
    await click('Close your matches');
    screen.getByRole('button', { name: 'View your matches (1)' });
  });

  it('keeps the question when an answer cannot be saved, and drops one answered elsewhere', async () => {
    const replies: Parameters<typeof stubServer>[0] = {
      'GET /api/listing-matches': { body: [match('1')] },
      'POST /api/listing-matches/1': { status: 500, body: {} },
    };
    await openWardrobe(replies);
    await click('View your matches (1)');
    await click('Yes');
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't save your answer/);
    screen.getByRole('heading', { name: 'Is this your Blouse 1?' });

    replies['POST /api/listing-matches/1'] = { status: 404, body: {} };
    await click('Yes');
    await waitFor(() => expect(screen.queryByRole('heading', { name: /Is this your/ })).toBeNull());
  });

  it('shows no button without matches, or when they cannot be loaded', async () => {
    await openWardrobe({ 'GET /api/listing-matches': { body: [] } });
    await screen.findByText('4 pieces');
    expect(screen.queryByRole('button', { name: /View your matches/ })).toBeNull();
    cleanup();

    await openWardrobe({});
    await screen.findByText('4 pieces');
    expect(screen.queryByRole('button', { name: /View your matches/ })).toBeNull();
  });
});
