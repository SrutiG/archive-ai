import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AddItemModal from '../components/AddItemModal';
import ServerData from '../components/ServerData';
import { preparePhoto } from '../utils/preparePhoto';
import { FakeImage, stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
// jsdom cannot open pictures
vi.mock('../utils/preparePhoto', () => ({ preparePhoto: vi.fn() }));

beforeEach(() => {
  vi.mocked(preparePhoto).mockImplementation(async (original, area) => new File(['x'], area ? 'part.jpg' : original.name));
  URL.createObjectURL = vi.fn(() => 'blob:picture');
  vi.stubGlobal('Image', FakeImage);
});
// jsdom has no scrollIntoView
Element.prototype.scrollIntoView = vi.fn();
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const sweater = { title: 'Gray Sweater', category: 'Tops', colors: ['gray'], likelyFabrics: ['wool'], warmth: 'warm' };
const sneakers = { title: 'White Sneakers', category: 'Shoes', imageUrl: 'https://shop.test/a.jpg' };

const openModal = (replies: Parameters<typeof stubServer>[0]) => {
  const fetchMock = stubServer({
    'GET /api/categories': { body: ['Tops', 'Shoes'] },
    'GET /api/subcategories': { body: {} },
    'POST /api/items': { body: wardrobeItem('1', 'Gray Sweater', 'Tops') },
    ...replies,
  });
  const onClose = vi.fn();
  const onItemsAdded = vi.fn();
  const onItemUpdated = vi.fn();
  render(
    <AddItemModal
      isOpen
      onClose={onClose}
      onItemsAdded={vi.fn()}
      onFoundItemsAdded={onItemsAdded}
      onItemUpdated={onItemUpdated}
      apiUrl="http://api.test"
      ownedTitles={['white sneakers']}
      loading={false}
      setLoading={vi.fn()}
    />,
    { wrapper: ({ children }) => <MemoryRouter><ServerData>{children}</ServerData></MemoryRouter> }
  );
  const sentItems = () =>
    fetchMock.mock.calls
      .filter(([url, options]) => url.endsWith('/api/items') && options?.method === 'POST')
      .map(([, options]) => Object.fromEntries((options!.body as FormData).entries()));
  const sentTo = (path: string) =>
    fetchMock.mock.calls.filter(([url]) => url.endsWith(path)).map(([, options]) => JSON.parse(String(options?.body)));
  return { onClose, onItemsAdded, onItemUpdated, fetchMock, sentItems, sentTo };
};

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const findIn = async (text: string) => {
  await click('Type a list');
  await userEvent.type(screen.getByLabelText('One piece on each line'), text);
  await click('Find my pieces');
};

describe('adding clothes from photos, links and lists', () => {
  it('reads links and the rest of the text apart, and adds everything at once', async () => {
    const { onItemsAdded, sentItems, sentTo } = openModal({
      'POST /api/found-items/from-text': { body: { items: [sweater] } },
      'POST /api/found-items/from-link': { body: { items: [sneakers] } },
    });
    await findIn('gray sweater https://shop.test/a');

    await screen.findByText('We found 2 pieces');
    expect(sentTo('/from-link')).toEqual([{ url: 'https://shop.test/a' }]);
    expect(sentTo('/from-text')).toEqual([{ text: 'gray sweater' }]);
    expect(screen.getByText('Wool').className).toBe('is-guess');
    expect(screen.getByText('Gray').className).toBe('');
    const owned = screen.getByText('You already have a piece with this name.');
    within(owned.closest('li')!).getByText('White Sneakers');

    await click('Add all 2 pieces');
    await waitFor(() => expect(onItemsAdded).toHaveBeenCalledTimes(1));
    expect(onItemsAdded.mock.calls[0][0]).toHaveLength(2);
    // Blanks are sent, or the server would pay to look for the details again
    expect(sentItems()).toContainEqual(expect.objectContaining({ title: 'Gray Sweater', fabrics: '["wool"]', brand: '', seasons: '[]' }));
    expect(sentItems()).toContainEqual(expect.objectContaining({ title: 'White Sneakers', imageUrl: 'https://shop.test/a.jpg' }));
  });

  it('says when a piece is known only from its link', async () => {
    openModal({ 'POST /api/found-items/from-link': { body: { items: [{ ...sneakers, isNamedByLink: true }] } } });
    await findIn('https://shop.test/a');
    await screen.findByText("The shop's page didn't open, so this comes from the link.");
  });

  it('also finds what was typed under another tab', async () => {
    const { sentTo } = openModal({
      'POST /api/found-items/from-text': { body: { items: [sweater] } },
      'POST /api/found-items/from-link': { body: { items: [sneakers] } },
    });
    await click('Shop links');
    await userEvent.type(screen.getByLabelText('Paste one link or several'), 'https://shop.test/a');
    await findIn('gray sweater');

    await screen.findByText('We found 2 pieces');
    expect(sentTo('/from-link')).toEqual([{ url: 'https://shop.test/a' }]);
    expect(sentTo('/from-text')).toEqual([{ text: 'gray sweater' }]);
  });

  it('gives each piece on a photo its own picture', async () => {
    const area = { left: 0.1, top: 0.2, width: 0.3, height: 0.4 };
    const { sentItems } = openModal({ 'POST /api/found-items/from-photo': { body: { items: [{ ...sweater, photoArea: area }] } } });
    await userEvent.upload(screen.getByLabelText('Choose photos'), new File(['x'], 'rail.jpg', { type: 'image/jpeg' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

    expect(preparePhoto).toHaveBeenCalledWith(expect.anything(), area);
    await waitFor(() => expect(sentItems()).toHaveLength(1));
    expect((sentItems()[0].photo as File).name).toBe('part.jpg');
    expect(sentItems()[0].photoArea).toBeUndefined();
  });

  it('shows what one photo can hold until the user has added pieces from one', async () => {
    openModal({
      'POST /api/found-items/from-photo': { body: { items: [sneakers] } },
      'POST /api/items': { body: wardrobeItem('1', 'White Sneakers', 'Shoes') },
    });
    screen.getByText('One photo, many pieces');
    await userEvent.upload(screen.getByLabelText('Choose photos'), new File(['x'], 'rail.jpg', { type: 'image/jpeg' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Add more' }));
    expect(screen.queryByText('One photo, many pieces')).toBeNull();
    screen.getByText(/One photo can hold several pieces/);
  });

  it('lets the user correct a piece and leave another out', async () => {
    const { sentItems } = openModal({ 'POST /api/found-items/from-text': { body: { items: [sweater, sneakers] } } });
    await findIn('gray sweater, white sneakers');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave out White Sneakers' }));
    await click('Change Gray Sweater');
    await userEvent.clear(screen.getByLabelText('Item Title *'));
    await userEvent.type(screen.getByLabelText('Item Title *'), 'Blue Sweater');
    await click('Looks right');

    expect(screen.getByText('Wool').className).toBe('');
    await click('Add 1 piece');
    await waitFor(() => expect(sentItems()).toHaveLength(1));
    expect(sentItems()[0].title).toBe('Blue Sweater');
  });

  it('says what could not be read, and keeps the rest', async () => {
    openModal({
      'POST /api/found-items/from-text': { body: { items: [sweater] } },
      'POST /api/found-items/from-link': { status: 502, body: { error: 'That shop did not answer.' } },
    });
    await findIn('gray sweater https://shop.test/a');

    await screen.findByText('We found 1 piece');
    expect((await screen.findByRole('alert')).textContent).toBe('https://shop.test/a: That shop did not answer.');
  });

  it('keeps a piece that could not be added, so that the user can try again', async () => {
    const { onClose, onItemsAdded } = openModal({
      'POST /api/found-items/from-text': { body: { items: [sweater] } },
      'POST /api/items': { status: 500, body: { error: 'Failed to create item' } },
    });
    await findIn('gray sweater');
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

    expect((await screen.findByRole('alert')).textContent).toBe("Gray Sweater wasn't added: Failed to create item");
    screen.getByRole('button', { name: 'Add 1 piece' });
    expect(onItemsAdded).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks once which of the new pieces are see-through, and how those are layered', async () => {
    const { onClose, onItemUpdated, fetchMock } = openModal({
      'POST /api/found-items/from-text': { body: { items: [sweater] } },
      'POST /api/items': { body: wardrobeItem('1', 'White Blouse', 'Tops', { sheerness: 'opaque' }) },
      'PUT /api/items/1': { body: {} },
    });
    await findIn('white blouse');
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));
    await screen.findByText('Which ones are see-through?');
    await click('White Blouse');
    await click('Save 1 as see-through');
    await screen.findByText('Which would you wear over another top?');
    await click('White Blouse');
    await click('Just this one');
    await click('None of these');

    await screen.findByText('1 piece added to your wardrobe');
    const answers = fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT').map(([, options]) => options?.body);
    expect(answers).toEqual(['{"sheerness":"sheer"}', '{"layering":"over"}']);
    expect(onItemUpdated).toHaveBeenLastCalledWith(expect.objectContaining({ id: '1', sheerness: 'sheer', layering: 'over' }));
    await click('Done');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not ask whether shoes are see-through', async () => {
    openModal({
      'POST /api/found-items/from-text': { body: { items: [sneakers] } },
      'POST /api/items': { body: wardrobeItem('1', 'White Sneakers', 'Shoes') },
    });
    await findIn('white sneakers');
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

    await screen.findByText('1 piece added to your wardrobe');
    await click('Add more');
    screen.getByLabelText('Choose photos');
  });

  it('does not ask whether jeans are see-through', async () => {
    openModal({
      'POST /api/found-items/from-text': { body: { items: [sneakers] } },
      'POST /api/items': { body: wardrobeItem('1', 'Blue Jeans', 'Bottoms', { subCategory: 'Jeans' }) },
    });
    await findIn('blue jeans');
    await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

    await screen.findByText('1 piece added to your wardrobe');
  });

  describe('finding a photo of a piece', () => {
    const boots = { title: 'Black Boots', description: 'Black boots.', brand: 'Ganni', category: 'Shoes', colors: ['black'], likelyFabrics: ['synthetic'] };
    const tall = { title: 'Tall boots', imageUrl: 'https://shop.test/tall.jpg' };
    const short = { title: 'Short boots', imageUrl: 'https://shop.test/short.jpg' };

    const openVersions = async (item: object, replies = {}) => {
      const modal = openModal({
        'POST /api/found-items/from-text': { body: { items: [item] } },
        'POST /api/found-items/shop-versions': { body: { versions: [tall, short] } },
        'POST /api/found-items/from-version': {
          body: { items: [{ ...short, productUrl: 'https://shop.test/short', description: 'Brown leather, 4 cm heel', category: 'Shoes', colors: ['brown'], fabrics: ['leather'], pattern: 'solid' }] },
        },
        ...replies,
      });
      await findIn('boots');
      await userEvent.click(await screen.findByRole('button', { name: 'Find a photo of Black Boots' }));
      return modal;
    };

    it('fills in the picked listing without changing what was already known', async () => {
      const { sentItems, sentTo } = await openVersions(boots);
      await userEvent.click(await screen.findByRole('button', { name: 'Short boots' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

      await waitFor(() => expect(sentItems()).toHaveLength(1));
      expect(sentTo('/shop-versions')).toEqual([{ description: 'Ganni Black Boots', difference: '' }]);
      expect(sentItems()[0]).toMatchObject({
        title: 'Black Boots', colors: '["black"]', fabrics: '["leather"]', pattern: 'solid', imageUrl: short.imageUrl,
        productUrl: 'https://shop.test/short', description: 'Brown leather, 4 cm heel',
      });
    });

    it('searches by itself, and offers the photos right in the list', async () => {
      const { sentItems } = openModal({
        'POST /api/found-items/from-text': { body: { items: [{ ...boots, category: 'Tops', subCategory: 'Other' }, sweater] } },
        'POST /api/found-items/shop-versions': { body: { versions: [tall, short] } },
        'POST /api/found-items/from-version': { body: { items: [{ ...short, category: 'Shoes', subCategory: 'Boots' }] } },
      });
      await findIn('ganni boots, gray sweater');
      const strip = within(await screen.findByRole('group', { name: 'Which Black Boots is yours?' }));
      // A sweater without a brand could be from anywhere
      expect(screen.getAllByText('Which one is yours?')).toHaveLength(1);
      await userEvent.click(strip.getByRole('button', { name: 'Short boots' }));

      await waitFor(() => expect(screen.queryByText('Which one is yours?')).toBeNull());
      await click('Add all 2 pieces');
      await waitFor(() => expect(sentItems()).toHaveLength(2));
      expect(sentItems()).toContainEqual(
        expect.objectContaining({ title: 'Black Boots', category: 'Shoes', subCategory: 'Boots', imageUrl: short.imageUrl })
      );
    });

    it('searches again with what is different', async () => {
      const { sentTo } = await openVersions(boots);
      await screen.findByText('Which shop photo is yours?');
      await click('None of these');
      await click('Shorter');

      await waitFor(() => expect(sentTo('/shop-versions')).toHaveLength(2));
      expect(sentTo('/shop-versions')[1]).toEqual({ description: 'Ganni Black Boots', difference: 'Shorter' });
    });

    it('asks what is different when none of the photos in the list is theirs', async () => {
      openModal({
        'POST /api/found-items/from-text': { body: { items: [boots] } },
        'POST /api/found-items/shop-versions': { body: { versions: [tall, short] } },
      });
      await findIn('ganni boots');
      await screen.findByRole('button', { name: 'Short boots' });
      await click('None of these');
      screen.getByLabelText("What's different?");
      await click('Show the photos again');
      screen.getByRole('button', { name: 'Short boots' });
    });

    it('asks for the brand before it searches', async () => {
      const { sentTo } = await openVersions({ ...boots, brand: undefined });
      expect(sentTo('/shop-versions')).toEqual([]);
      await userEvent.type(screen.getByLabelText('What brand is it?'), 'Everlane');
      await click('Search shops');

      await screen.findByText('Which shop photo is yours?');
      expect(sentTo('/shop-versions')[0].description).toBe('Everlane Black Boots');
    });

    it('takes a photo when no shop has it', async () => {
      const { sentItems } = await openVersions(boots, { 'POST /api/found-items/shop-versions': { body: { versions: [] } } });
      await screen.findByText(/We couldn't find it in the shops/);
      await userEvent.upload(screen.getByLabelText('Use my own photo'), new File(['x'], 'mine.jpg', { type: 'image/jpeg' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Add 1 piece' }));

      await waitFor(() => expect(sentItems()).toHaveLength(1));
      expect((sentItems()[0].photo as File).name).toBe('mine.jpg');
    });
  });
});
