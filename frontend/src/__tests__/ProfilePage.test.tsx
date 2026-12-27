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

const pick = (choice: string) => userEvent.click(screen.getByRole('radio', { name: choice }));
const isPicked = (choice: string) => screen.getByRole<HTMLInputElement>('radio', { name: choice }).checked;

describe('ProfilePage', () => {
  it('shows what was saved, and saves changes', async () => {
    const fetchMock = await openProfile();
    expect(field('Height').value).toBe('66');
    screen.getByRole('option', { name: '5 ft 6 in', selected: true });
    expect(field('Waist').value).toBe('28.5');
    expect(isPicked('Black')).toBe(true);
    screen.getByText('COS');

    await userEvent.selectOptions(field('Height'), '5 ft 2 in');
    await userEvent.clear(field('Waist'));
    await userEvent.type(field('Waist'), '29.');
    expect(field('Waist').value).toBe('29.');
    await userEvent.type(field('Waist'), '5');
    await userEvent.type(field('Hips'), '38');
    await userEvent.type(field('Weight'), '140');
    await userEvent.type(field('Shoe Size'), '42 EU');
    await pick('Tan');
    await pick('Cool');
    await pick('Wavy 2C');
    await save();

    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock)).toEqual({
      ...SAVED, weightUnit: 'lbs', height: 62, waist: 29.5, hips: 38, weight: 140, shoeSize: '42 EU',
      skinColor: 'Tan', skinUndertone: 'Cool', hairTexture: 'Wavy 2C', chest: null, inseam: null,
    });
  });

  it('takes only numbers, and only whole ones for weight', async () => {
    await openProfile();
    await userEvent.type(field('Chest'), '3a6b');
    expect(field('Chest').value).toBe('36');
    await userEvent.type(field('Weight'), '14.0');
    expect(field('Weight').value).toBe('140');
  });

  it('converts every measurement to metric', async () => {
    const fetchMock = await openProfile({ 'GET /api/user/profile': { body: { ...SAVED, weight: 131, weightUnit: 'lbs' } } });
    await pick('Centimeters and kilograms');
    expect(field('Height').value).toBe('168');
    expect(field('Weight').value).toBe('59');
    expect(field('Waist').value).toBe('72.4');

    await save();
    expect(sentProfile(fetchMock)).toMatchObject({
      height: 168, heightUnit: 'cm', weight: 59, weightUnit: 'kg', waist: 72.4, measurementsUnit: 'cm',
    });
  });

  it('gets the same numbers back after looking at the other units', async () => {
    await openProfile({ 'GET /api/user/profile': { body: { ...SAVED, weight: 131, weightUnit: 'lbs' } } });
    await pick('Centimeters and kilograms');
    await pick('Feet, inches and pounds');
    expect(field('Height').value).toBe('66');
    expect(field('Weight').value).toBe('131');
    expect(field('Waist').value).toBe('28.5');
  });

  it('opens in metric for someone who saved in metric', async () => {
    await openProfile({ 'GET /api/user/profile': { body: { height: 170, heightUnit: 'cm', waist: 30, measurementsUnit: 'inches' } } });
    expect(isPicked('Centimeters and kilograms')).toBe(true);
    expect(field('Height').value).toBe('170');
    expect(field('Waist').value).toBe('76.2');
  });

  it('finds the choices that typed details mean', async () => {
    await openProfile({
      'GET /api/user/profile': { body: { skinColor: 'Tan - Cool Undertones', hairColor: 'black', hairTexture: 'straight ' } },
    });
    expect(['Tan', 'Cool', 'Black', 'Straight'].map(isPicked)).toEqual([true, true, true, true]);
  });

  it('keeps typed details that match no choice', async () => {
    const fetchMock = await openProfile({ 'GET /api/user/profile': { body: { ...SAVED, hairTexture: 'Curly - 2C' } } });
    expect(isPicked('Curly - 2C')).toBe(true);
    await save();
    expect(sentProfile(fetchMock)).toMatchObject({ hairTexture: 'Curly - 2C' });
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
    await userEvent.selectOptions(field('Height'), 'Not set');
    await userEvent.click(screen.getByRole('button', { name: 'Clear hair color' }));
    await save();

    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock)).toMatchObject({ waist: null, hairColor: null, height: null });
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
