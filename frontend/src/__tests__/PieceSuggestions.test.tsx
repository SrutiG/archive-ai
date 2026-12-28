import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WardrobePage from '../pages/WardrobePage';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

afterEach(cleanup);

const piece = (label: string, title: string) => ({
  label,
  drawing: 'scarf',
  item: { title, category: 'Accessories', subCategory: 'Scarf', colors: ['black'], fabrics: ['wool'], warmth: 'warm' },
});
const COLD = {
  reason: 'cold',
  city: 'Portland',
  kinds: [
    {
      id: 'scarves', name: 'Scarves', noun: 'scarf', example: 'Long',
      pieces: [piece('Black wool', 'Black Wool Scarf'), piece('Gray wool', 'Gray Wool Scarf')],
    },
    { id: 'gloves', name: 'Gloves', noun: 'gloves', example: 'Knit', pieces: [piece('Black leather', 'Black Leather Gloves')] },
  ],
};
const scarf = wardrobeItem('9', 'Black Wool Scarf', 'Accessories', { fabrics: ['wool'], colors: ['black'] });

const openWardrobe = async (replies: Parameters<typeof stubServer>[0] = {}) => {
  const fetchMock = stubServer({
    'GET /api/items': { body: [wardrobeItem('1', 'Silk Blouse', 'Tops', { fabrics: ['silk'] })] },
    'GET /api/piece-suggestions': { body: COLD },
    'POST /api/items': { body: scarf },
    'DELETE /api/items/9': { body: {} },
    'PUT /api/piece-suggestions/not-owned/gloves': { body: {} },
    'DELETE /api/piece-suggestions/not-owned/gloves': { body: {} },
    'PUT /api/piece-suggestions/dismissal': { body: {} },
    'DELETE /api/piece-suggestions/dismissal': { body: {} },
    ...replies,
  });
  render(<WardrobePage apiUrl="http://api.test" />, { wrapper: ServerData });
  await screen.findByText('Silk Blouse');
  await userEvent.click(screen.getByRole('button', { name: /^Improve your wardrobe/ }));
  return fetchMock;
};
const card = () => screen.findByRole('region', { name: 'Suggestions' });
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
const openCard = () => click('Tap what I own');
const callsTo = (fetchMock: ReturnType<typeof stubServer>, method: string, path: string) =>
  fetchMock.mock.calls.filter(([url, options]) => (options?.method ?? 'GET') === method && String(url).endsWith(path));

describe('suggested pieces', () => {
  it('adds what the user taps, with its details, and can undo it', async () => {
    const fetchMock = await openWardrobe();
    const suggestions = within(await card());
    suggestions.getByRole('heading', { name: "It's cold in Portland" });
    suggestions.getByText('Scarves, gloves');
    expect(suggestions.queryByRole('button', { name: 'Black wool' })).toBeNull();
    await openCard();

    await click('Black wool');
    await click('Add 1 piece');
    await screen.findByText('1 piece added.');
    await screen.findByText('Black Wool Scarf');
    expect(screen.queryByRole('region', { name: 'Suggestions' })).toBeNull();
    const form = callsTo(fetchMock, 'POST', '/api/items')[0][1]?.body as FormData;
    expect(Object.fromEntries(form)).toMatchObject({
      title: 'Black Wool Scarf', subCategory: 'Scarf', colors: '["black"]', fabrics: '["wool"]', warmth: 'warm',
    });

    await click('Undo');
    await card();
    expect(screen.queryByText('Black Wool Scarf')).toBeNull();
    expect(callsTo(fetchMock, 'DELETE', '/api/items/9')).toHaveLength(1);
  });

  it('adds a piece that the user describes', async () => {
    const fetchMock = await openWardrobe({ 'POST /api/found-items/from-text': { body: { items: [scarf] } } });
    await openCard();
    await userEvent.click(within(await screen.findByRole('group', { name: 'Scarves' })).getByRole('button', { name: 'Something else' }));
    await userEvent.type(screen.getByLabelText('Describe it in a few words'), 'long with fringe');
    await click('Add 1 piece');
    await screen.findByText('1 piece added.');
    const [, options] = callsTo(fetchMock, 'POST', '/api/found-items/from-text')[0];
    expect(JSON.parse(String(options?.body))).toEqual({ text: 'One scarf: long with fringe' });
  });

  it('names what could not be added', async () => {
    await openWardrobe({ 'POST /api/items': { status: 500, body: { error: 'no' } } });
    await openCard();
    await click('Black wool');
    await click('Add 1 piece');
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't add Black Wool Scarf/);
    await card();
  });

  it('remembers what the user does not own, and can undo it', async () => {
    const fetchMock = await openWardrobe();
    await openCard();
    await click("Don't own any Gloves");
    expect(screen.queryByRole('button', { name: 'Black leather' })).toBeNull();
    expect(callsTo(fetchMock, 'PUT', '/not-owned/gloves')).toHaveLength(1);
    await click('Undo for Gloves');
    await screen.findByRole('button', { name: 'Black leather' });
    expect(callsTo(fetchMock, 'DELETE', '/not-owned/gloves')).toHaveLength(1);
  });

  it('goes away with one tap, and comes back with undo', async () => {
    const fetchMock = await openWardrobe();
    await click('Dismiss suggestions');
    await screen.findByText('Hidden for a month.');
    expect(callsTo(fetchMock, 'PUT', '/dismissal')).toHaveLength(1);
    await click('Undo');
    await card();
  });

  it('asks a plain question when the weather is not the reason, and shows nothing when nothing is missing', async () => {
    await openWardrobe({ 'GET /api/piece-suggestions': { body: { reason: 'extras', kinds: COLD.kinds } } });
    await screen.findByRole('heading', { name: 'Do you own any of these?' });
    expect(screen.queryByText(/Weather by/)).toBeNull();
    cleanup();

    const fetchMock = await openWardrobe({ 'GET /api/piece-suggestions': { body: { kinds: [] } } });
    await waitFor(() => expect(callsTo(fetchMock, 'GET', '/api/piece-suggestions')).toHaveLength(1));
    expect(screen.queryByRole('region', { name: 'Suggestions' })).toBeNull();
  });
});
