import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServerData from '../components/ServerData';
import ProfilePage from '../pages/ProfilePage';
import { stubServer } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const SAVED = {
  height: 66,
  heightUnit: 'inches',
  waist: 28.5,
  measurementsUnit: 'inches',
  brands: ['COS'],
  hairColor: 'Black',
  stylePreferences: 'Minimal',
};

const openProfile = async (replies: Parameters<typeof stubServer>[0] = {}) => {
  const fetchMock = stubServer({
    'GET /api/user/profile': { body: SAVED },
    'POST /api/user/profile': { body: SAVED },
    ...replies,
  });
  render(<ProfilePage />, { wrapper: ServerData });
  await screen.findByRole('button', { name: 'Save Profile' });
  return fetchMock;
};
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save Profile' }));
const sentProfile = (fetchMock: ReturnType<typeof stubServer>) =>
  JSON.parse(String(fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')?.[1]?.body));

describe('ProfilePage', () => {
  it('shows what was saved, and saves changes', async () => {
    const fetchMock = await openProfile();
    expect(field('Height').value).toBe('66');
    expect(field('Waist').value).toBe('28.5');
    expect(field('Hair Color (Optional)').value).toBe('Black');
    screen.getByText('COS');

    await userEvent.clear(field('Waist'));
    await userEvent.type(field('Waist'), '29.');
    expect(field('Waist').value).toBe('29.');
    await userEvent.type(field('Waist'), '5');
    await userEvent.type(field('Hips'), '38');
    await userEvent.type(field('Weight'), '140.5');
    await userEvent.type(field('Shoe Size'), '42 EU');
    await userEvent.type(field('Skin Color (Optional)'), 'Tan');
    await save();

    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock)).toEqual({
      ...SAVED, waist: 29.5, hips: 38, weight: 140.5, shoeSize: '42 EU', skinColor: 'Tan',
    });
  });

  it('takes only numbers for measurements', async () => {
    await openProfile();
    await userEvent.type(field('Chest'), '3a6b');
    expect(field('Chest').value).toBe('36');
  });

  it('changes the unit of all body measurements together', async () => {
    const fetchMock = await openProfile();
    const units = field('Waist').parentElement!.querySelector('select')!;
    await userEvent.selectOptions(units, 'cm');
    expect(field('Hips').parentElement!.querySelector('select')!.value).toBe('cm');

    await save();
    expect(sentProfile(fetchMock)).toMatchObject({ measurementsUnit: 'cm', heightUnit: 'inches' });
  });

  it('says why a profile was not saved', async () => {
    await openProfile({ 'POST /api/user/profile': { status: 400, body: { error: 'That text is too long.' } } });
    await save();
    await screen.findByText('That text is too long.');
    expect(screen.queryByText('Profile updated successfully!')).toBeNull();
  });

  it('clears what the user empties', async () => {
    const fetchMock = await openProfile();
    await userEvent.clear(field('Waist'));
    await userEvent.clear(field('Hair Color (Optional)'));
    await save();

    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock)).toMatchObject({ waist: null, hairColor: '', height: 66 });
  });

  it('says so when the profile fails to load, instead of showing an empty form', async () => {
    const replies: Parameters<typeof stubServer>[0] = { 'GET /api/user/profile': { status: 500, body: {} } };
    stubServer(replies);
    render(<ProfilePage />, { wrapper: ServerData });
    await screen.findByText(/couldn't load your profile/);
    expect(screen.queryByRole('button', { name: 'Save Profile' })).toBeNull();

    replies['GET /api/user/profile'] = { body: SAVED };
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Save Profile' });
  });
});
