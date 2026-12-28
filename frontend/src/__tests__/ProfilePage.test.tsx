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

const NO_RULES = { 'GET /api/style-rules': { body: [] }, 'GET /api/items': { body: [] } };

const openProfile = async (replies: Parameters<typeof stubServer>[0] = {}) => {
  const fetchMock = stubServer({
    ...NO_RULES,
    'GET /api/user/profile': { body: SAVED },
    'POST /api/user/profile': { body: SAVED },
    ...replies,
  });
  render(<ProfilePage apiUrl="http://api.test" />, { wrapper: ServerData });
  await screen.findByRole('button', { name: 'Save Profile' });
  return fetchMock;
};
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const heightInFeet = () => `${field('Height, feet').value} ft ${field('Height, inches').value} in`;
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save Profile' }));
const saveStyle = () => userEvent.click(screen.getByRole('button', { name: 'Save style' }));
const sentProfile = (fetchMock: ReturnType<typeof stubServer>) =>
  JSON.parse(String(fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')?.[1]?.body));

const pick = (choice: string) => userEvent.click(screen.getByRole('radio', { name: choice }));
const toggle = (choice: string) => userEvent.click(screen.getByRole('checkbox', { name: choice }));
const isPicked = (choice: string) => screen.getByRole<HTMLInputElement>('radio', { name: choice }).checked;

describe('ProfilePage', () => {
  it('shows what was saved, and saves changes', async () => {
    const fetchMock = await openProfile();
    expect(heightInFeet()).toBe('5 ft 6 in');
    expect(field('Waist').value).toBe('28.5');
    expect(isPicked('Black')).toBe(true);
    screen.getByText('COS');

    await userEvent.clear(field('Height, inches'));
    await userEvent.type(field('Height, inches'), '2');
    await userEvent.clear(field('Waist'));
    await userEvent.type(field('Waist'), '29.');
    expect(field('Waist').value).toBe('29.');
    await userEvent.type(field('Waist'), '5');
    await userEvent.type(field('Hips'), '38');
    await userEvent.type(field('Weight'), '140');
    await userEvent.type(field('Shoe Size'), '42 EU');
    await userEvent.type(field('City'), 'Portland, Maine');
    await pick('Tan');
    await pick('Cool');
    await pick('Wavy 2C');
    await save();

    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock)).toEqual({
      heightUnit: 'inches', measurementsUnit: 'inches', hairColor: 'Black', weightUnit: 'lbs', height: 62, waist: 29.5, hips: 38, weight: 140, shoeSize: '42 EU',
      skinColor: 'Tan', skinUndertone: 'Cool', hairTexture: 'Wavy 2C', chest: null, inseam: null, bodyShape: null, city: 'Portland, Maine',
    });
  });

  it('saves a body shape from the list, or in the user\'s own words', async () => {
    const fetchMock = await openProfile({ 'GET /api/user/profile': { body: { ...SAVED, bodyShape: 'long legs' } } });
    const ownWords = 'Which is closest to your shape? Something else';
    expect(field(ownWords).value).toBe('long legs');

    await pick('Hips wider than shoulders');
    expect(screen.queryByLabelText(ownWords)).toBeNull();
    await save();
    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock).bodyShape).toBe('Hips wider than shoulders');

    fetchMock.mockClear();
    await pick('Something else');
    await userEvent.type(field(ownWords), 'short waist');
    await save();
    await vi.waitFor(() => expect(sentProfile(fetchMock).bodyShape).toBe('short waist'));
  });

  it('saves the style on its own', async () => {
    const fetchMock = await openProfile({
      'GET /api/user/profile': { body: { ...SAVED, favoriteColors: ['Pink', 'rust'], comfortNeeds: ['Flat shoes'] } },
    });
    expect(field('What colors do you like to wear? Other').value).toBe('rust');

    await pick('Safe');
    await toggle('Classic');
    await toggle('Neutrals');
    await toggle('Flat shoes');
    await pick('Cold');
    await userEvent.type(field('In your own words'), ' and warm');
    await saveStyle();

    await screen.findByText('Your style is saved.');
    expect(sentProfile(fetchMock)).toEqual({
      usualBoldness: 'Safe', favoriteStyles: ['Classic'], preferredFit: null, favoriteColors: ['Pink', 'Neutrals', 'rust'],
      comfortNeeds: [], bodyTemperature: 'Cold', brands: ['COS'], stylePreferences: 'Minimal and warm',
    });
    await pick('Bold');
    expect(screen.queryByText('Your style is saved.')).toBeNull();
  });

  it('takes a comfort need in words, and forgets it when Other is unpicked', async () => {
    const fetchMock = await openProfile();
    const [, comfortOther] = screen.getAllByRole('checkbox', { name: 'Other' });
    await userEvent.click(comfortOther);
    await userEvent.type(field('What makes clothes comfortable for you? Other'), 'no wool');
    await saveStyle();
    await screen.findByText('Your style is saved.');
    expect(sentProfile(fetchMock)).toMatchObject({ comfortNeeds: ['no wool'] });

    fetchMock.mockClear();
    await userEvent.click(comfortOther);
    await saveStyle();
    await screen.findByText('Your style is saved.');
    expect(sentProfile(fetchMock)).toMatchObject({ comfortNeeds: [] });
  });

  it('takes up to four styles', async () => {
    await openProfile();
    for (const style of ['Minimalist', 'Classic', 'Modern', 'Edgy']) await toggle(style);
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Boho' }).disabled).toBe(true);
    await toggle('Edgy');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Boho' }).disabled).toBe(false);
  });

  it('takes only numbers, and only whole ones for weight', async () => {
    await openProfile();
    await userEvent.type(field('Chest'), '3a6b');
    expect(field('Chest').value).toBe('36');
    await userEvent.type(field('Weight'), '14.0');
    expect(field('Weight').value).toBe('140');
  });

  it.each([
    { feet: '5', inches: '', shown: '5 ft  in', height: 60 },
    { feet: '5', inches: '14', shown: '6 ft 2 in', height: 74 },
    { feet: '', inches: '66', shown: '5 ft 6 in', height: 66 },
  ])('reads "$feet" feet and "$inches" inches as $height inches', async ({ feet, inches, shown, height }) => {
    const fetchMock = await openProfile({ 'GET /api/user/profile': { body: {} } });
    if (feet) await userEvent.type(field('Height, feet'), feet);
    if (inches) await userEvent.type(field('Height, inches'), inches);
    await userEvent.tab();
    expect(heightInFeet()).toBe(shown);
    await save();
    expect(sentProfile(fetchMock)).toMatchObject({ height });
  });

  it('does not save inches without feet', async () => {
    const fetchMock = await openProfile();
    await userEvent.clear(field('Height, feet'));
    await save();
    expect(fetchMock).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: 'POST' }));
  });

  it('keeps the less common measurements closed until asked for', async () => {
    await openProfile();
    const more = field('Waist').closest('details');
    expect(more?.open).toBe(false);
    await userEvent.click(screen.getByText('More measurements'));
    expect(more?.open).toBe(true);
    expect(more?.contains(field('Shoe Size'))).toBe(true);
    expect(field('Weight').closest('details')).toBeNull();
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
    expect(heightInFeet()).toBe('5 ft 6 in');
    expect(field('Weight').value).toBe('131');
    expect(field('Waist').value).toBe('28.5');
  });

  it('opens in metric for someone who saved in metric', async () => {
    await openProfile({ 'GET /api/user/profile': { body: { height: 170, heightUnit: 'cm', waist: 30, measurementsUnit: 'inches' } } });
    expect(isPicked('Centimeters and kilograms')).toBe(true);
    expect(field('Height').value).toBe('170');
    expect(field('Waist').value).toBe('76.2');
  });

  it('leaves typed details from before unpicked', async () => {
    const fetchMock = await openProfile({ 'GET /api/user/profile': { body: { ...SAVED, hairTexture: 'Curly - 2C' } } });
    expect(screen.queryByText('Curly - 2C')).toBeNull();
    await pick('Wavy 2C');
    await save();
    expect(sentProfile(fetchMock)).toMatchObject({ hairTexture: 'Wavy 2C', hairColor: 'Black' });
  });

  it('says why a profile was not saved', async () => {
    await openProfile({ 'POST /api/user/profile': { status: 400, body: { error: 'That text is too long.' } } });
    await save();
    expect((await screen.findByRole('alert')).textContent).toBe('That text is too long.');
    expect(screen.queryByText('Profile updated successfully!')).toBeNull();
  });

  it('clears what the user empties', async () => {
    const fetchMock = await openProfile();
    await userEvent.clear(field('Waist'));
    await userEvent.clear(field('Height, feet'));
    await userEvent.clear(field('Height, inches'));
    await userEvent.click(screen.getByRole('button', { name: 'Clear hair color' }));
    await save();

    await screen.findByText('Profile updated successfully!');
    expect(sentProfile(fetchMock)).toMatchObject({ waist: null, hairColor: null, height: null });
  });

  it('says so when the profile fails to load, instead of showing an empty form', async () => {
    const replies: Parameters<typeof stubServer>[0] = { ...NO_RULES, 'GET /api/user/profile': { status: 500, body: {} } };
    stubServer(replies);
    render(<ProfilePage apiUrl="http://api.test" />, { wrapper: ServerData });
    await screen.findByText(/couldn't load your profile/);
    expect(screen.queryByRole('button', { name: 'Save Profile' })).toBeNull();

    replies['GET /api/user/profile'] = { body: SAVED };
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Save Profile' });
  });
});
