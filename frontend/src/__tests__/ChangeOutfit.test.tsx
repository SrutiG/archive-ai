import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import ServerData from '../components/ServerData';
import OutfitsPage from '../pages/OutfitsPage';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

const ITEMS = [
  wardrobeItem('1', 'Silk Blouse', 'Tops'),
  wardrobeItem('2', 'Wool Trousers', 'Bottoms'),
  wardrobeItem('3', 'Suede Loafers', 'Shoes'),
  wardrobeItem('4', 'Ankle Boots', 'Shoes'),
  wardrobeItem('5', 'Canvas Sneakers', 'Shoes'),
  wardrobeItem('6', 'Silver Cuff', 'Jewelry'),
];
const OUTFIT = { items: ['Silk Blouse', 'Wool Trousers', 'Suede Loafers'], justification: 'Sharp.', stylingSuggestions: ['Tuck in the blouse.'] };
const SAVED = { id: 's1', itemIds: ['1', '2', '3'], itemTitles: OUTFIT.items, createdAt: '2026-01-01T00:00:00Z', prompt: 'Lunch' };
const CHANGED = {
  ...SAVED, id: 's2', itemIds: ['1', '2', '4'], itemTitles: ['Silk Blouse', 'Wool Trousers', 'Ankle Boots'],
  justification: 'Still sharp.', stylingSuggestions: [],
};
const OLD_PICTURE = 'https://storage.test/old.webp';
const NEW_PICTURE = 'https://storage.test/new.webp';

type Replies = Parameters<typeof stubServer>[0];
const baseReplies = (): Replies => ({
  'GET /api/items': { body: ITEMS },
  'GET /api/user/profile': { body: {} },
  'GET /api/outfits/saved': { body: [] },
  'GET /api/outfits/feedback': { body: [] },
  'GET /api/outfits/status': { body: { clicksUsed: 0, maxClicks: 10, remaining: 10 } },
  'GET /api/style-rules': { body: [] },
  'POST /api/outfits/generate': { body: { outfits: [OUTFIT], clicksUsed: 1, maxClicks: 10 } },
  'GET /api/outfits/pictures': { body: { pictures: [{ itemIds: ['1', '2', '3'], imageUrl: OLD_PICTURE }], remaining: 10, figure: 'mannequin' } },
  'POST /api/outfits/picture': { body: { imageUrl: NEW_PICTURE, isOutdated: false, drawnFromPhotos: [] } },
  'POST /api/outfits/save': { body: CHANGED },
  'POST /api/outfits/feedback': { body: { id: 'f1' } },
});

const open = (tab = '') =>
  render(
    <MemoryRouter initialEntries={[`/outfits${tab}`]}>
      <OutfitsPage apiUrl="http://api.test" />
    </MemoryRouter>,
    { wrapper: ServerData }
  );
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));
const changeNewOutfit = async () => {
  open();
  await press('Make 5 outfits');
  await press('Change it');
  return within(screen.getByRole('dialog', { name: 'Change this outfit' }));
};
const changeSavedOutfit = async () => {
  open('?tab=saved');
  await userEvent.click(within(await screen.findByRole('article')).getByRole('button'));
  await press('Change it');
  return within(screen.getByRole('dialog', { name: 'Change this outfit' }));
};
const sent = (fetchMock: ReturnType<typeof stubServer>, path: string) =>
  fetchMock.mock.calls
    .filter(([url, options]) => url.endsWith(path) && options?.method === 'POST')
    .map(([, options]) => JSON.parse(String(options?.body)));
const swapLoafersForBoots = async () => {
  await press('Swap Suede Loafers');
  await press('Ankle Boots');
};
const shownPicture = () => within(screen.getByRole('dialog')).getByRole<HTMLImageElement>('img', { name: 'The outfit, drawn by AI' }).src;

beforeEach(() => {
  localStorage.clear();
  // jsdom has no layout, so it cannot scroll
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe('changing a new outfit', () => {
  it('asks for one picture after all the changes, made from the one that exists', async () => {
    const fetchMock = stubServer(baseReplies());
    await changeNewOutfit();
    await swapLoafersForBoots();
    await press('Take off Silk Blouse');
    await press('Put back Silk Blouse');
    expect(sent(fetchMock, '/api/outfits/picture')).toEqual([]);
    expect(shownPicture()).toBe(OLD_PICTURE);

    await press('Update picture');
    await waitFor(() => expect(shownPicture()).toBe(NEW_PICTURE));
    expect(sent(fetchMock, '/api/outfits/picture')).toEqual([{ itemIds: ['1', '2', '4'], redraw: false, changedFrom: ['1', '2', '3'] }]);

    // Both versions have a picture now, so going back and forth is free
    await press('Undo');
    await press('Undo');
    await press('Undo');
    expect(shownPicture()).toBe(OLD_PICTURE);
    await swapLoafersForBoots();
    expect(shownPicture()).toBe(NEW_PICTURE);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Update picture' }).disabled).toBe(true);
  });

  it('saves and likes the changed outfit, shows it in place of the first, and draws its missing picture', async () => {
    const fetchMock = stubServer(baseReplies());
    const dialog = await changeNewOutfit();
    await swapLoafersForBoots();
    await userEvent.click(dialog.getByRole('button', { name: 'Like and save' }));

    await screen.findByRole('button', { name: 'Liked and saved' });
    expect(screen.queryByRole('dialog')).toBeNull();
    screen.getByText('Ankle Boots');
    screen.getByText('Still sharp.');
    expect(screen.queryByText('Suede Loafers')).toBeNull();
    expect(sent(fetchMock, '/api/outfits/save')).toEqual([{ itemIds: ['1', '2', '4'], changedFrom: ['1', '2', '3'] }]);
    expect(sent(fetchMock, '/api/outfits/feedback')).toMatchObject([{ itemIds: ['1', '2', '4'], type: 'like' }]);
    expect(sent(fetchMock, '/api/outfits/picture')).toHaveLength(1);
  });

  it('can add a piece of any kind, and take it off again', async () => {
    stubServer(baseReplies());
    await changeNewOutfit();
    await press('Add a piece');
    await userEvent.selectOptions(screen.getByLabelText('Kind of clothes'), 'Jewelry');
    await press('Silver Cuff');
    await press('Take off Silver Cuff');

    expect(screen.queryByText('Silver Cuff')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Update picture' }).disabled).toBe(true);
  });

  it('puts pieces that break a rule of the user last, and says which rule', async () => {
    const rule = { id: 'r1', text: 'No boots with these trousers', neverTogether: [['2'], ['4']] };
    stubServer({ ...baseReplies(), 'GET /api/style-rules': { body: [rule] } });
    await changeNewOutfit();
    await press('Swap Suede Loafers');

    await screen.findByText('Your rule: never with Wool Trousers');
    const picker = within(screen.getByRole('region', { name: 'Swap Suede Loafers' }));
    expect(picker.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
      'Canvas Sneakers',
      'Ankle BootsYour rule: never with Wool Trousers',
    ]);
  });

  it('keeps the changes when saving fails, and asks before it drops them', async () => {
    stubServer({ ...baseReplies(), 'POST /api/outfits/save': { status: 500, body: { error: 'Not saved' } } });
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    const dialog = await changeNewOutfit();
    await swapLoafersForBoots();
    await userEvent.click(dialog.getByRole('button', { name: 'Like and save' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Not saved');

    await userEvent.click(dialog.getByRole('button', { name: 'Close' }));
    expect(confirm).toHaveBeenCalledOnce();
    dialog.getByText('Ankle Boots');
  });
});

describe('changing a saved outfit', () => {
  it('saves a new outfit next to the original, and opens it', async () => {
    const replies: Replies = { ...baseReplies(), 'GET /api/outfits/saved': { body: [SAVED] } };
    const fetchMock = stubServer(replies);
    await changeSavedOutfit();
    await swapLoafersForBoots();
    replies['GET /api/outfits/saved'] = { body: [CHANGED, SAVED] };
    await press('Save as a new outfit');

    const opened = within(await screen.findByRole('dialog', { name: 'Saved outfit' }));
    opened.getByText('Ankle Boots');
    expect(screen.getAllByRole('article', { hidden: true })).toHaveLength(2);
    expect(sent(fetchMock, '/api/outfits/save')).toEqual([{ itemIds: ['1', '2', '4'], changedFrom: ['1', '2', '3'], prompt: 'Lunch' }]);
    expect(sent(fetchMock, '/api/outfits/picture')).toHaveLength(1);
    expect(sent(fetchMock, '/api/outfits/feedback')).toEqual([]);
  });

  it('starts without a piece that was deleted', async () => {
    const lost = wardrobeItem('9', 'Lost Hat', 'Accessories');
    const outfit = { ...SAVED, itemIds: ['1', '2', '9'], itemTitles: ['Silk Blouse', 'Wool Trousers', 'Lost Hat'], deletedItems: [lost] };
    stubServer({ ...baseReplies(), 'GET /api/outfits/saved': { body: [outfit] } });
    await changeSavedOutfit();

    screen.getByText('Deleted from your wardrobe');
    expect(screen.queryByRole('button', { name: /(Swap|Put back|Take off) Lost Hat/ })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save as a new outfit' }).disabled).toBe(false);
  });
});
