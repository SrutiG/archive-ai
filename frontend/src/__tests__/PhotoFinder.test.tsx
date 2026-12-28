import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import PhotoFinder from '../components/PhotoFinder';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const photo = { imageUrl: 'https://shop.test/a.jpg' };
const coat = wardrobeItem('coat', 'Poldo Coat', 'Outerwear', { brand: 'S Max Mara', createdAt: '2026-02-01T00:00:00Z' });
const tee = wardrobeItem('tee', 'Black Tee', 'Tops');

const Wardrobe = () => {
  const [items, setItems] = useState<WardrobeItem[]>([tee, wardrobeItem('done', 'Blue Jeans', 'Bottoms', photo), coat]);
  const replaceItem = (updated: WardrobeItem) => setItems(current => current.map(item => (item.id === updated.id ? updated : item)));
  return <PhotoFinder items={items} onItemUpdated={replaceItem} />;
};

it('goes through the pieces without a photo, newest first', async () => {
  const fetchMock = stubServer({
    'POST /api/found-items/shop-versions': { body: { versions: [{ title: 'Black coat', ...photo }] } },
    'POST /api/items/coat/version': { body: { ...coat, ...photo, productUrl: 'https://shop.test/coat', fabrics: ['wool'] } },
  });
  render(<Wardrobe />, { wrapper: ServerData });
  await userEvent.click(screen.getByRole('button', { name: 'Find photos of 2 pieces' }));
  screen.getByText('1 of 2');
  await userEvent.click(await screen.findByRole('button', { name: 'Black coat' }));

  // The tee has no brand to search with
  await screen.findByLabelText('What brand is it?');
  screen.getByText('2 of 2');
  screen.getByText('Added to Poldo Coat: photo, link to the shop, fabrics.');
  await userEvent.click(screen.getByRole('button', { name: 'Skip this one' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  screen.getByRole('button', { name: 'Find photos of 1 piece' });

  const searches = fetchMock.mock.calls.filter(([url]) => url.endsWith('/shop-versions'));
  expect(searches.map(([, options]) => JSON.parse(String(options?.body)).description)).toEqual(['S Max Mara Poldo Coat']);
});
