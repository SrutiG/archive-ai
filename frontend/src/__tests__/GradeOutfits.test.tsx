import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import GradeOutfits from '../components/GradeOutfits';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

const ITEMS = [wardrobeItem('1', 'Silk Blouse', 'Tops')] as WardrobeItem[];
const PICNIC = {
  outfitId: 'o1',
  itemIds: ['1', 'gone'],
  itemTitles: ['Silk Blouse', 'Old Jeans'],
  createdAt: '2026-01-02',
  prompt: 'Picnic',
  justification: 'Light and easy.',
  stylingSuggestions: ['Tuck in the blouse.', 'Roll the sleeves.'],
  picture: { id: 'p1', imageUrl: 'https://photos.test/p1.webp' },
  feedback: { type: 'dislike', feedback: 'too plain' },
};
const ONLY_PICTURE = {
  itemIds: ['1'], itemTitles: ['Silk Blouse'], createdAt: '2026-01-01', stylingSuggestions: [],
  picture: { id: 'p2', imageUrl: 'https://photos.test/p2.webp' },
};

const open = (past: object[], replies: Parameters<typeof stubServer>[0] = {}) => {
  const fetchMock = stubServer({
    'GET /api/past-outfits': { body: past },
    'PUT /api/past-outfits/o1/grade': { body: {} },
    'PUT /api/past-outfits/pictures/p1/grade': { body: {} },
    'PUT /api/past-outfits/pictures/p2/grade': { body: {} },
    ...replies,
  });
  render(<GradeOutfits items={ITEMS} apiUrl="http://api.test" />, { wrapper: ServerData });
  return fetchMock;
};
const sentTo = (fetchMock: ReturnType<typeof stubServer>, path: string) =>
  fetchMock.mock.calls.filter(([url]) => url.endsWith(path)).map(([, options]) => JSON.parse(String(options?.body)));
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
const inGroup = (question: string, answer: string) =>
  screen.getAllByLabelText(answer).find(input => input.closest('fieldset')?.textContent?.includes(question)) as HTMLInputElement;

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(cleanup);

it('grades an outfit, its suggestions and its picture, and goes on to the next', async () => {
  const fetchMock = open([PICNIC, ONLY_PICTURE]);
  await screen.findByText('1 of 2.', { exact: false });
  expect(screen.getByText('Old Jeans')).toBeTruthy();
  expect(screen.getByText('You disliked this outfit: "too plain"')).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save and next' }).disabled).toBe(true);

  await userEvent.click(screen.getByLabelText('No, not my style'));
  await userEvent.click(inGroup('fit what you asked for', 'Yes'));
  await userEvent.click(screen.getByLabelText('Roll the sleeves.'));
  await userEvent.click(inGroup('show the outfit right', 'No'));
  await userEvent.click(screen.getByLabelText('Something is missing'));
  await click('Save and next');

  await screen.findByText('2 of 2.', { exact: false });
  expect(sentTo(fetchMock, '/o1/grade')).toEqual([{ verdict: 'style', fitsRequest: true, unwantedSuggestions: ['Roll the sleeves.'] }]);
  expect(sentTo(fetchMock, '/pictures/p1/grade')).toEqual([{ isRight: false, problems: ['Something is missing'] }]);
  expect(screen.queryByText('Would you wear it?')).toBeNull();
});

it('goes back to an answer that was saved, and offers what was skipped at the end', async () => {
  open([PICNIC, ONLY_PICTURE]);
  await click('Skip');
  await screen.findByText('2 of 2.', { exact: false });
  await userEvent.click(screen.getByLabelText('Yes'));
  await click('Save and next');
  await screen.findByText(/You graded 1 of 2/);

  await click('Look at your grades again');
  expect((await screen.findByLabelText<HTMLInputElement>('Yes')).checked).toBe(true);
  await click('Skip');
  await click('Grade the 1 you skipped');
  expect(await screen.findByText('Would you wear it?')).toBeTruthy();
});

it('keeps the answers when they could not be saved', async () => {
  open([PICNIC], { 'PUT /api/past-outfits/o1/grade': { status: 500, body: { error: 'down' } } });
  await userEvent.click(await screen.findByLabelText('No, wrong for anyone'));
  await click('Save and next');

  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>('No, wrong for anyone').checked).toBe(true);
});

it('leaves out what is graded, but asks about a picture that was drawn later', async () => {
  const grade = { verdict: 'wear', unwantedSuggestions: [] };
  open([{ ...PICNIC, grade }, { ...ONLY_PICTURE, picture: { ...ONLY_PICTURE.picture, grade: { isRight: true, problems: [] } } }]);

  await screen.findByText('1 of 1.', { exact: false });
  expect(inGroup('Would you wear it', 'Yes').checked).toBe(true);
});

it('says when there is nothing to grade yet', async () => {
  open([]);
  await screen.findByText('Nothing to grade yet');
});
