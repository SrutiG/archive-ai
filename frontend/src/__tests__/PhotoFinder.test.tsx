import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import PhotoFinder from '../components/PhotoFinder';
import ServerData from '../components/ServerData';
import { FakeImage, stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

beforeEach(() => vi.stubGlobal('Image', FakeImage));
afterEach(cleanup);

const photo = { imageUrl: 'https://shop.test/a.jpg' };
const coat = wardrobeItem('coat', 'Poldo Coat', 'Outerwear', { brand: 'S Max Mara', createdAt: '2026-02-01T00:00:00Z' });
const tee = wardrobeItem('tee', 'Black Tee', 'Tops');

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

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
  screen.getByText('Poldo Coat saved');
  await press('Skip');
  screen.getByText('1 of 2 have a photo now');
  await press('Done');
  expect(screen.queryByRole('dialog')).toBeNull();
  screen.getByRole('button', { name: 'Find photos of 1 piece' });

  const searches = fetchMock.mock.calls.filter(([url]) => url.endsWith('/shop-versions'));
  expect(searches.map(([, options]) => JSON.parse(String(options?.body)).description)).toEqual(['S Max Mara Poldo Coat']);
});

it('goes back to a skipped piece, also after the last one, without searching again', async () => {
  const fetchMock = stubServer({
    'POST /api/found-items/shop-versions': { body: { versions: [{ title: 'Black coat', ...photo }] } },
    'POST /api/items/coat/version': { body: { ...coat, ...photo } },
  });
  render(<Wardrobe />, { wrapper: ServerData });
  await press('Find photos of 2 pieces');
  await screen.findByRole('button', { name: 'Black coat' });
  screen.getByRole('button', { name: 'Use my own photo' });
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  await press('Skip');
  await press('Skip');
  screen.getByText('0 of 2 have a photo now');
  await press('Back');
  screen.getByText('2 of 2');
  await press('Skip');
  await press('Poldo Coat');
  screen.getByText('1 of 2');
  await userEvent.click(await screen.findByRole('button', { name: 'Black coat' }));

  await screen.findByText('Poldo Coat saved');
  screen.getByText('2 of 2');
  await press('Back');
  screen.getByText('Pick another shop photo');
  expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/shop-versions'))).toHaveLength(1);
});

it('counts a photo that the shop took down as none, and leaves out listings whose photo does not open', async () => {
  const gone = { imageUrl: 'https://shop.test/gone.jpg' };
  const bag = wardrobeItem('bag', 'Sling Bag', 'Bags', { ...gone, brand: 'Everlane' });
  stubServer({
    'POST /api/found-items/shop-versions': { body: { versions: [{ title: 'Old listing', ...gone }, { title: 'Sling bag', ...photo }] } },
    'POST /api/items/bag/version': { body: { ...bag, ...photo } },
  });
  const onItemUpdated = vi.fn();
  render(<PhotoFinder items={[bag, wardrobeItem('done', 'Blue Jeans', 'Bottoms', photo)]} onItemUpdated={onItemUpdated} />, { wrapper: ServerData });
  await userEvent.click(await screen.findByRole('button', { name: 'Find photos of 1 piece' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sling bag' }));

  await screen.findByText('Sling Bag saved');
  expect(screen.queryByRole('button', { name: 'Old listing' })).toBeNull();
  expect(onItemUpdated).toHaveBeenCalledWith(expect.objectContaining(photo));
});

it('shows the first photos again when a search for what is different finds nothing', async () => {
  const replies = { 'POST /api/found-items/shop-versions': { body: { versions: [{ title: 'S Max Mara long coat', ...photo }] } } };
  stubServer(replies);
  render(<Wardrobe />, { wrapper: ServerData });
  await press('Find photos of 2 pieces');
  await screen.findByText('long coat');
  replies['POST /api/found-items/shop-versions'] = { body: { versions: [] } };
  await press('None of these');
  await press('Shorter');
  await screen.findByText(/We couldn't find it in the shops/);
  await press('Show the photos again');
  await screen.findByRole('button', { name: 'S Max Mara long coat' });
});
