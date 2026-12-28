import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import ServerData from '../components/ServerData';
import WardrobeProgress from '../components/WardrobeProgress';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const KNOWN = { warmth: 'medium', formalities: ['casual'] };
const ring = wardrobeItem('ring', 'Silver Ring', 'Jewelry');
const boots = wardrobeItem('boots', 'Ankle Boots', 'Shoes', { ...KNOWN, subCategory: 'Boots', colors: ['black'], silhouettes: ['flat-heel', 'ankle-length'], warmth: undefined });
const coat = wardrobeItem('coat', 'Wool Coat', 'Outerwear', { ...KNOWN, fabrics: ['wool'] });

const Wardrobe = ({ initialItems }: { initialItems: WardrobeItem[] }) => {
  const [items, setItems] = useState(initialItems);
  const replaceItem = (updated: WardrobeItem) =>
    setItems(current => current.map(item => (item.id === updated.id ? updated : item)));
  return <WardrobeProgress items={items} onItemUpdated={replaceItem} apiUrl="http://api.test" />;
};

const openRound = async (items: WardrobeItem[], replies = {}) => {
  const saves = Object.fromEntries(items.map(({ id }) => [`PUT /api/items/${id}`, { body: {} }]));
  const fetchMock = stubServer({ 'GET /api/outfits/saved': { body: [] }, ...saves, ...replies });
  render(<Wardrobe initialItems={items} />, { wrapper: ServerData });
  await userEvent.click(await screen.findByRole('button', { name: /quick question/ }));
  const saved = () =>
    fetchMock.mock.calls
      .filter(([, options]) => options?.method === 'PUT')
      .map(([url, options]) => [url.split('/').pop(), JSON.parse(String(options?.body))]);
  return { saved };
};
const choose = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('WardrobeProgress', () => {
  it('asks three questions, saves each answer, and shows what is complete', async () => {
    const { saved } = await openRound([coat, ring, boots]);
    screen.getByText('0 of 3 pieces complete');
    screen.getByText('1 of 3');
    // Pieces that need one answer come before the coat, which needs three
    screen.getByText("What's the color of Silver Ring?");
    await choose('Silver');
    await screen.findByText('When would you wear your Ankle Boots?');
    await choose('Cold days');
    await screen.findByText("What's the color of Wool Coat?");
    await choose('Black');

    await screen.findByText('2 more complete');
    expect(saved()).toEqual([
      ['ring', { colors: ['silver'] }],
      ['boots', { warmth: 'warm' }],
      ['coat', { colors: ['black'] }],
    ]);
    await choose('Keep going');
    await screen.findByText("What's the neckline of Wool Coat?");
    screen.getByText('1 of 2');
  });

  it('does not ask a skipped question again in the next round', async () => {
    const { saved } = await openRound([coat, ring]);
    await choose('Skip');
    await screen.findByText("What's the color of Wool Coat?");
    await choose('Skip');
    await screen.findByText("What's the neckline of Wool Coat?");
    await choose('Skip');
    await choose('Keep going');

    await screen.findByText("What's the length of Wool Coat?");
    await choose('Skip');
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    expect(saved()).toEqual([]);
  });

  it('starts with the pieces in saved outfits', async () => {
    const outfit = { id: '1', itemIds: ['coat'], itemTitles: ['Wool Coat'], createdAt: '2026-01-01T00:00:00Z' };
    const replies = { 'GET /api/outfits/saved': { body: [outfit] } };
    stubServer(replies);
    render(<Wardrobe initialItems={[ring, coat]} />, { wrapper: ServerData });
    await screen.findByRole('button', { name: 'Answer 3 quick questions' });
    // The order changes once the saved outfits have loaded
    await vi.waitFor(async () => {
      await userEvent.click(screen.getByRole('button', { name: /quick questions/ }));
      const question = screen.queryByText("What's the color of Wool Coat?");
      if (!question) await choose('Close');
      expect(question).not.toBeNull();
    });
  });

  it('tells how warm many pieces are from two picks', async () => {
    const pieces = ['Parka', 'Sundress', 'Jeans', 'Loafers'].map(title =>
      wardrobeItem(title, title, 'Shoes', { colors: ['black'], formalities: ['casual'] })
    );
    const { saved } = await openRound(pieces);
    screen.getByText('Which would you wear in the snow?');
    await choose('Parka');
    await choose('Just this one');
    screen.getByText('And which are for hot days?');
    expect(screen.queryByRole('button', { name: 'Parka' })).toBeNull();
    await choose('Sundress');
    await choose('Just this one');

    await screen.findByText('4 more complete');
    expect(Object.fromEntries(saved())).toEqual({
      Parka: { warmth: 'warm' }, Sundress: { warmth: 'lightweight' }, Jeans: { warmth: 'medium' }, Loafers: { warmth: 'medium' },
    });
  });

  it('stays on the question when the answer could not be saved', async () => {
    await openRound([ring], { 'PUT /api/items/ring': { status: 500, body: {} } });
    await choose('Silver');

    await screen.findByText(/That answer wasn't saved/);
    screen.getByText("What's the color of Silver Ring?");
  });
});
