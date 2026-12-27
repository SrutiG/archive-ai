import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CompareOutfitsPage from '../pages/CompareOutfitsPage';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

const OPEN = { id: 'c1', prompt: 'Family lunch', left: ['1', '2'], right: ['3', '2'], outfitNumber: 1, outfitCount: 5 };
const RESULTS = { stylist: 1, strongStylist: 6, tie: 3 };

const baseReplies = (): Parameters<typeof stubServer>[0] => ({
  'GET /api/items': {
    body: [
      wardrobeItem('1', 'Silk Blouse', 'Tops'),
      wardrobeItem('2', 'Wool Trousers', 'Bottoms'),
      wardrobeItem('3', 'Grey Hoodie', 'Tops'),
    ],
  },
  'GET /api/outfit-comparisons': { body: { total: 10, judged: 0 } },
  'POST /api/outfit-comparisons': { body: { total: 10, judged: 0, open: OPEN } },
  'PUT /api/outfit-comparisons/c1/choice': { body: { total: 10, judged: 10, results: RESULTS } },
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <CompareOutfitsPage apiUrl="http://api.test" />
    </MemoryRouter>,
    { wrapper: ServerData }
  );
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

afterEach(cleanup);

describe('CompareOutfitsPage', () => {
  it('shows both outfits, saves the choice and shows the result at the end', async () => {
    const fetchMock = stubServer(baseReplies());
    renderPage();
    await click('Start');

    await screen.findByText('Family lunch');
    expect(within(screen.getByRole('region', { name: 'Outfit A' })).getByText('Silk Blouse')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Outfit B' })).getByText('Grey Hoodie')).toBeTruthy();
    expect(screen.queryByText(/model preferred/)).toBeNull();

    await userEvent.type(screen.getByRole('textbox'), 'A is too plain');
    await click('Outfit B is better');
    await screen.findByText('Stronger model preferred: 6');
    const save = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT');
    expect(JSON.parse(String(save?.[1]?.body))).toEqual({ choice: 'right', notes: 'A is too plain' });
  });

  it('goes on to the next request after a choice', async () => {
    const replies = baseReplies();
    replies['GET /api/outfit-comparisons'] = { body: { total: 10, judged: 0, open: OPEN } };
    replies['PUT /api/outfit-comparisons/c1/choice'] = { body: { total: 10, judged: 1 } };
    replies['POST /api/outfit-comparisons'] = {
      body: { total: 10, judged: 1, open: { ...OPEN, id: 'c2', prompt: 'Office day' } },
    };
    stubServer(replies);
    renderPage();
    await click('About the same');
    await screen.findByText('Office day');
    expect(screen.getByText('Request 2 of 10, outfit 1 of 5')).toBeTruthy();
  });

  it('shows the next outfit of the same request without making new ones', async () => {
    const replies = baseReplies();
    replies['GET /api/outfit-comparisons'] = { body: { total: 10, judged: 0, open: OPEN } };
    replies['PUT /api/outfit-comparisons/c1/choice'] = {
      body: { total: 10, judged: 0, open: { ...OPEN, id: 'c2', outfitNumber: 2 } },
    };
    const fetchMock = stubServer(replies);
    renderPage();
    await userEvent.type(await screen.findByRole('textbox'), 'B is too plain');
    await click('Outfit A is better');
    await screen.findByText('Request 1 of 10, outfit 2 of 5');
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('');
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);
  });

  it('offers to try again when the outfits could not be made', async () => {
    const replies = baseReplies();
    const working = replies['POST /api/outfit-comparisons'];
    replies['POST /api/outfit-comparisons'] = { status: 503, body: { error: 'The AI service is busy' } };
    stubServer(replies);
    renderPage();
    await click('Start');
    await screen.findByRole('alert');

    replies['POST /api/outfit-comparisons'] = working;
    await click('Try again');
    await screen.findByText('Family lunch');
  });

  it('explains when there are no past requests', async () => {
    const replies = baseReplies();
    replies['GET /api/outfit-comparisons'] = { body: { total: 0, judged: 0 } };
    stubServer(replies);
    renderPage();
    await screen.findByText(/nothing to compare yet/);
  });
});
