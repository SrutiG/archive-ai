import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServerData from '../components/ServerData';
import StyleRules from '../components/StyleRules';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const NO_HEELS = { id: 'r1', text: 'No heels at family lunches' };
const NO_BOOTS = { id: 'r2', text: 'No boots with joggers', neverTogether: [['1'], ['2', 'gone']] };

const openRules = async (replies: Parameters<typeof stubServer>[0] = {}) => {
  const fetchMock = stubServer({
    'GET /api/items': { body: [wardrobeItem('1', 'Joggers', 'Bottoms'), wardrobeItem('2', 'Boots', 'Shoes')] },
    'GET /api/style-rules': { body: [NO_HEELS, NO_BOOTS] },
    ...replies,
  });
  render(<StyleRules apiUrl="http://api.test" />, { wrapper: ServerData });
  await screen.findByRole('button', { name: 'Add a rule' });
  return fetchMock;
};
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const pickItem = async (list: string, title: string) => {
  await userEvent.type(screen.getByLabelText(list), title);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(title) }));
};
const sentRule = (fetchMock: ReturnType<typeof stubServer>, method: string) =>
  JSON.parse(String(fetchMock.mock.calls.find(([, options]) => options?.method === method)?.[1]?.body));

describe('StyleRules', () => {
  it('shows the rules, with the items that are kept apart', async () => {
    await openRules();
    screen.getByText('No heels at family lunches');
    screen.getByText('Never Joggers with Boots');
  });

  it('adds a rule about two items', async () => {
    const added = { id: 'r3', text: 'Joggers are for home', neverTogether: [['1'], ['2']] };
    const fetchMock = await openRules({ 'POST /api/style-rules': { body: added } });
    await click('Add a rule');
    await userEvent.type(screen.getByLabelText('Rule'), added.text);
    await pickItem('Never wear', 'Joggers');
    await click('Save rule');
    expect(screen.getByRole('alert').textContent).toBe('Choose items for both sides, or for neither.');

    await pickItem('With', 'Boots');
    await click('Save rule');
    await screen.findByText('Joggers are for home');
    expect(sentRule(fetchMock, 'POST')).toEqual({ text: added.text, neverTogether: [['1'], ['2']] });
    expect(screen.queryByLabelText('Rule')).toBeNull();
  });

  it('offers examples to start from, only until there is a rule', async () => {
    const fetchMock = await openRules({
      'GET /api/style-rules': { body: [] },
      'POST /api/style-rules': { body: { id: 'r1', text: 'Never black with navy shoes' } },
    });
    await click('Never black with navy');
    expect(screen.getByLabelText<HTMLInputElement>('Rule').value).toBe('Never black with navy');
    await click('Cancel');
    await click('Add a rule');
    expect(screen.getByLabelText<HTMLInputElement>('Rule').value).toBe('');
    await click('Cancel');

    await click('Never black with navy');
    await userEvent.type(screen.getByLabelText('Rule'), ' shoes');
    await click('Save rule');
    await screen.findByRole('button', { name: 'Edit rule: Never black with navy shoes' });
    expect(sentRule(fetchMock, 'POST')).toEqual({ text: 'Never black with navy shoes' });
    expect(screen.queryByText('You have no rules yet')).toBeNull();
  });

  it('changes a rule and keeps the items that are still in the wardrobe', async () => {
    const changed = { ...NO_BOOTS, text: 'No boots with joggers!', neverTogether: [['1'], ['2']] };
    const fetchMock = await openRules({ 'PUT /api/style-rules/r2': { body: changed } });
    await click('Edit rule: No boots with joggers');
    await userEvent.type(screen.getByLabelText('Rule'), '!');
    await click('Save rule');
    await screen.findByText('No boots with joggers!');
    expect(sentRule(fetchMock, 'PUT')).toEqual({ text: changed.text, neverTogether: changed.neverTogether });
  });

  it('deletes a rule, and says so when that fails', async () => {
    const replies: Parameters<typeof stubServer>[0] = {
      'DELETE /api/style-rules/r1': { status: 500, body: { error: 'Failed to delete your rule' } },
    };
    const fetchMock = await openRules(replies);
    await click('Delete rule: No heels at family lunches');
    await screen.findByText('Failed to delete your rule');

    fetchMock.mockImplementation(async () => new Response('{"success":true}'));
    await click('Delete rule: No heels at family lunches');
    await vi.waitFor(() => expect(screen.queryByText('No heels at family lunches')).toBeNull());
  });

  it('keeps the form open when saving fails', async () => {
    await openRules({ 'POST /api/style-rules': { status: 400, body: { error: 'You can have up to 50 rules.' } } });
    await click('Add a rule');
    await userEvent.type(screen.getByLabelText('Rule'), 'One more');
    await click('Save rule');
    await screen.findByText('You can have up to 50 rules.');
    expect(screen.getByLabelText<HTMLInputElement>('Rule').value).toBe('One more');
  });

  it('suggests rules, which the user adds, edits or dismisses', async () => {
    const suggested = [{ text: 'No plain outfits' }, { text: 'No boots at picnics' }, { text: 'Only black' }];
    const fetchMock = await openRules({
      'POST /api/style-rules/suggestions': { body: suggested },
      'POST /api/style-rules': { body: { id: 'r3', text: 'No plain outfits' } },
    });
    await click('Suggest rules from my notes');
    await userEvent.click(await screen.findByRole('button', { name: 'Add rule: No plain outfits' }));
    await screen.findByRole('button', { name: 'Edit rule: No plain outfits' });
    expect(screen.queryByRole('button', { name: 'Add rule: No plain outfits' })).toBeNull();

    await click('Dismiss suggestion: Only black');
    expect(screen.queryByText('Only black')).toBeNull();

    await click('Edit suggestion: No boots at picnics');
    await userEvent.type(screen.getByLabelText('Rule'), ' in summer');
    await click('Save rule');
    await screen.findByRole('button', { name: 'Suggest rules from my notes' });
    const added = fetchMock.mock.calls.filter(([url, options]) => String(url).endsWith('/style-rules') && options?.method === 'POST');
    expect(added.map(([, options]) => JSON.parse(String(options?.body)).text)).toEqual(['No plain outfits', 'No boots at picnics in summer']);
  });

  it('says so when the notes point to no rule', async () => {
    await openRules({ 'POST /api/style-rules/suggestions': { body: [] } });
    await click('Suggest rules from my notes');
    await screen.findByText(/don't point to a new rule yet/);
  });

  it('says why rules could not be suggested', async () => {
    await openRules({ 'POST /api/style-rules/suggestions': { status: 503, body: { error: 'The AI service account is out of credit.' } } });
    await click('Suggest rules from my notes');
    await screen.findByText('The AI service account is out of credit.');
  });
});
