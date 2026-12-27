import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import StockPhotoImage from '../components/StockPhotoImage';
import { wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const answerWithColor = () => {
  const fetchMock = vi.fn(async (url: string) => {
    const color = new URL(url).searchParams.get('color');
    return new Response(JSON.stringify({ url: `https://photos.test/${color}.webp` }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};
const show = (item: ReturnType<typeof wardrobeItem>) =>
  render(<StockPhotoImage item={item} apiUrl="http://api.test" exampleLabel="Example photo" />);
const shownUrls = () => screen.getAllByRole('img').map(image => image.getAttribute('src'));

it('asks once for each type and main color', async () => {
  const fetchMock = answerWithColor();
  show(wardrobeItem('1', 'Pink Sweater', 'Tops', { subCategory: 'Sweaters', colors: ['pink', 'white'] }));
  show(wardrobeItem('2', 'Rose Knit', 'Tops', { subCategory: 'Sweaters', colors: ['pink'] }));
  show(wardrobeItem('3', 'Gray Sweater', 'Tops', { subCategory: 'Sweaters', colors: ['gray'] }));

  await waitFor(() =>
    expect(shownUrls()).toEqual([
      'https://photos.test/pink.webp',
      'https://photos.test/pink.webp',
      'https://photos.test/gray.webp',
    ])
  );
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('uses a labelled stock photo when the own photo does not load', async () => {
  answerWithColor();
  show(wardrobeItem('1', 'Red Coat', 'Outerwear', { imageUrl: 'https://shop.test/gone.jpg', colors: ['red'] }));
  expect(shownUrls()).toEqual(['https://shop.test/gone.jpg']);
  expect(screen.queryByText('Example photo')).toBeNull();

  fireEvent.error(screen.getByRole('img'));

  await waitFor(() => expect(shownUrls()).toEqual(['https://photos.test/red.webp']));
  screen.getByText('Example photo');
});

it('keeps the built-in picture when the stock photo does not load either', async () => {
  answerWithColor();
  show(wardrobeItem('1', 'Teal Bag', 'Bags', { colors: ['teal'] }));
  await waitFor(() => expect(shownUrls()).toEqual(['https://photos.test/teal.webp']));

  fireEvent.error(screen.getByRole('img'));

  expect(shownUrls()).toEqual(['/static/placeholder-women-accessories-bag.png']);
});
