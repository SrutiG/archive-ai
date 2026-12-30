import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServerData from '../components/ServerData';
import ProfilePage from '../pages/ProfilePage';
import { stubServer } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
const refreshUser = vi.hoisted(() => vi.fn());
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1', name: 'Sam' }, refreshUser }) }));

afterEach(cleanup);
beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

const SAVED = {
  height: 66,
  heightUnit: 'inches',
  waist: 28.5,
  measurementsUnit: 'inches',
  brands: ['COS'],
  hairColor: 'Black',
  stylePreferences: 'Minimal',
};

const NO_PHOTOS = { 'GET /api/user/photos': { body: { photos: [], pictureCount: 0 } } };
const NO_RULES = { 'GET /api/style-rules': { body: [] }, 'GET /api/items': { body: [] } };

type Tab = 'Style' | 'Comfort' | 'Body' | 'Attributes' | 'Visualize' | 'Rules';
const openTab = (name: Tab) => userEvent.click(screen.getByRole('tab', { name }));

const openProfile = async (tab: Tab, replies: Parameters<typeof stubServer>[0] = {}) => {
  const fetchMock = stubServer({
    ...NO_RULES,
    ...NO_PHOTOS,
    'GET /api/user/profile': { body: SAVED },
    'POST /api/user/profile': { body: SAVED },
    ...replies,
  });
  render(<ProfilePage apiUrl="http://api.test" />, { wrapper: ServerData });
  await screen.findByRole('tab', { name: tab });
  await openTab(tab);
  return fetchMock;
};
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const heightInFeet = () => `${field('Height, feet').value} ft ${field('Height, inches').value} in`;
const sentChanges = (fetchMock: ReturnType<typeof stubServer>): Record<string, unknown>[] =>
  fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST').map(([, options]) => JSON.parse(String(options?.body)));
/** What the server holds after every save so far. */
const savedChanges = (fetchMock: ReturnType<typeof stubServer>) => Object.assign({}, ...sentChanges(fetchMock));
const expectSaved = (fetchMock: ReturnType<typeof stubServer>, changes: object) =>
  vi.waitFor(() => expect(savedChanges(fetchMock)).toEqual(changes), { timeout: 3000 });
const expectSavedAmongOthers = (fetchMock: ReturnType<typeof stubServer>, changes: object) =>
  vi.waitFor(() => expect(savedChanges(fetchMock)).toMatchObject(changes), { timeout: 3000 });

const pick = (choice: string) => userEvent.click(screen.getByRole('radio', { name: choice }));
const toggle = (choice: string) => userEvent.click(screen.getByRole('checkbox', { name: choice }));
const isPicked = (choice: string) => screen.getByRole<HTMLInputElement>('radio', { name: choice }).checked;

describe('ProfilePage', () => {
  it('shows one tab at a time, and moves between them with the arrow keys', async () => {
    await openProfile('Style');
    screen.getByRole('group', { name: 'Styles you like' });
    expect(screen.queryByRole('group', { name: 'Skin tone' })).toBeNull();

    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Rules');
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement?.textContent).toBe('Visualize');
    await userEvent.keyboard('{ArrowLeft}');
    screen.getByRole('group', { name: 'Skin tone' });
    expect(screen.queryByRole('group', { name: 'Styles you like' })).toBeNull();
  });

  it('keeps a half-written rule while another tab is open', async () => {
    await openProfile('Rules');
    await userEvent.click(await screen.findByRole('button', { name: 'Add a rule' }));
    await userEvent.type(field('Rule'), 'No shorts');
    await openTab('Style');
    await openTab('Rules');
    expect(field('Rule').value).toBe('No shorts');
  });

  it('shows and saves measurements, all of them together', async () => {
    const fetchMock = await openProfile('Body');
    expect(heightInFeet()).toBe('5 ft 6 in');
    expect(field('Waist').value).toBe('28.5');

    await userEvent.clear(field('Height, inches'));
    await userEvent.type(field('Height, inches'), '2');
    await userEvent.clear(field('Waist'));
    await userEvent.type(field('Waist'), '29.');
    expect(field('Waist').value).toBe('29.');
    await userEvent.type(field('Waist'), '5');
    await userEvent.type(field('Hips'), '38');
    await userEvent.type(field('Weight'), '140');
    await userEvent.type(field('Shoe Size'), '42 EU');

    await expectSaved(fetchMock, {
      heightUnit: 'inches', measurementsUnit: 'inches', weightUnit: 'lbs', height: 62, waist: 29.5, hips: 38, weight: 140,
      chest: null, inseam: null, shoeSize: '42 EU',
    });
  });

  it('saves a body shape from the list, or in the user\'s own words', async () => {
    const fetchMock = await openProfile('Body', { 'GET /api/user/profile': { body: { ...SAVED, bodyShape: 'long legs' } } });
    const ownWords = 'Which is closest to your shape? Something else';
    expect(field(ownWords).value).toBe('long legs');

    await pick('Pear Hips wider than shoulders');
    expect(screen.queryByLabelText(ownWords)).toBeNull();
    await expectSaved(fetchMock, { bodyShape: 'Hips wider than shoulders' });

    await pick('Something else Describe it yourself');
    await userEvent.type(field(ownWords), 'short waist');
    await expectSaved(fetchMock, { bodyShape: 'short waist' });
  });

  it('saves only what changed, once for changes made together', async () => {
    const fetchMock = await openProfile('Attributes');
    expect(isPicked('Black')).toBe(true);
    await pick('Tan');
    await pick('Cool');
    await userEvent.click(screen.getByRole('button', { name: 'Clear hair color' }));
    await screen.findByText('Saved');
    expect(sentChanges(fetchMock)).toEqual([{ skinColor: 'Tan', skinUndertone: 'Cool', hairColor: null }]);
  });

  it('saves style and comfort', async () => {
    const fetchMock = await openProfile('Style', {
      'GET /api/user/profile': { body: { ...SAVED, favoriteColors: ['Pink', 'rust'], comfortNeeds: ['Flat shoes'] } },
    });
    screen.getByText('COS');
    expect(field('What colors do you like to wear? Other').value).toBe('rust');
    await pick('Safe');
    await pick("Men's");
    await toggle('Classic');
    await toggle('Neutrals');
    await userEvent.type(field('In your own words'), ' and warm');
    await openTab('Comfort');
    await toggle('Flat shoes');
    await pick('Cold');

    await expectSaved(fetchMock, {
      usualBoldness: 'Safe', shopSection: "Men's", favoriteStyles: ['Classic'], favoriteColors: ['Pink', 'Neutrals', 'rust'],
      stylePreferences: 'Minimal and warm', comfortNeeds: [], bodyTemperature: 'Cold',
    });
  });

  it('takes comfort needs from several groups, and one in words', async () => {
    const fetchMock = await openProfile('Comfort');
    await userEvent.type(field('Anything else'), 'no wool');
    await toggle('Easy to fasten');
    await toggle('Soft fabrics');
    await expectSaved(fetchMock, { comfortNeeds: ['Easy to fasten', 'Soft fabrics', 'no wool'] });
    await toggle('Easy to fasten');
    await userEvent.clear(field('Anything else'));
    await expectSaved(fetchMock, { comfortNeeds: ['Soft fabrics'] });
  });

  it('changes the name, and keeps what was typed when that fails', async () => {
    const fetchMock = await openProfile('Style', { 'PUT /api/me': { status: 500, body: {} } });
    await userEvent.click(screen.getByRole('button', { name: 'Change your name' }));
    expect(field('Your name').value).toBe('Sam');
    await userEvent.clear(field('Your name'));
    await userEvent.type(field('Your name'), 'Alex');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText("We couldn't save your name. Please try again.");
    expect(field('Your name').value).toBe('Alex');
    expect(refreshUser).not.toHaveBeenCalled();
    expect(JSON.parse(String(fetchMock.mock.calls.slice(-1)[0][1]?.body))).toEqual({ name: 'Alex' });

    stubServer({ 'PUT /api/me': { body: { name: 'Alex' } } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Change your name' });
    expect(refreshUser).toHaveBeenCalledOnce();
  });

  it('takes up to four styles', async () => {
    await openProfile('Style');
    for (const style of ['Minimalist', 'Classic', 'Modern', 'Edgy']) await toggle(style);
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Boho' }).disabled).toBe(true);
    await toggle('Edgy');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Boho' }).disabled).toBe(false);
  });

  it('takes only numbers, and only whole ones for weight', async () => {
    await openProfile('Body');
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
    const fetchMock = await openProfile('Body', { 'GET /api/user/profile': { body: {} } });
    if (feet) await userEvent.type(field('Height, feet'), feet);
    if (inches) await userEvent.type(field('Height, inches'), inches);
    await userEvent.tab();
    expect(heightInFeet()).toBe(shown);
    await expectSavedAmongOthers(fetchMock, { height });
  });

  it('keeps the saved height when only inches are left', async () => {
    const fetchMock = await openProfile('Body');
    await userEvent.clear(field('Height, feet'));
    await userEvent.type(field('Weight'), '140');
    await expectSavedAmongOthers(fetchMock, { weight: 140, height: 66 });
  });

  it('keeps the less common measurements closed until asked for', async () => {
    await openProfile('Body');
    const more = field('Waist').closest('details');
    expect(more?.open).toBe(false);
    await userEvent.click(screen.getByText('More measurements'));
    expect(more?.contains(screen.getByText(/everything here except shoe size is sent to OpenAI/))).toBe(true);
    expect(more?.open).toBe(true);
    expect(more?.contains(field('Shoe Size'))).toBe(true);
    expect(field('Weight').closest('details')).toBeNull();
  });

  it('converts every measurement to metric', async () => {
    const fetchMock = await openProfile('Body', { 'GET /api/user/profile': { body: { ...SAVED, weight: 131, weightUnit: 'lbs' } } });
    await pick('Centimeters and kilos');
    expect(field('Height').value).toBe('168');
    expect(field('Weight').value).toBe('59');
    expect(field('Waist').value).toBe('72.4');
    await expectSavedAmongOthers(fetchMock, {
      height: 168, heightUnit: 'cm', weight: 59, weightUnit: 'kg', waist: 72.4, measurementsUnit: 'cm',
    });
  });

  it('gets the same numbers back after looking at the other units', async () => {
    await openProfile('Body', { 'GET /api/user/profile': { body: { ...SAVED, weight: 131, weightUnit: 'lbs' } } });
    await pick('Centimeters and kilos');
    await pick('Feet and pounds');
    expect(heightInFeet()).toBe('5 ft 6 in');
    expect(field('Weight').value).toBe('131');
    expect(field('Waist').value).toBe('28.5');
  });

  it('opens in metric for someone who saved in metric, and never saves a number without its unit', async () => {
    const fetchMock = await openProfile('Body', {
      'GET /api/user/profile': { body: { height: 170, heightUnit: 'cm', waist: 30, measurementsUnit: 'inches' } },
    });
    expect(isPicked('Centimeters and kilos')).toBe(true);
    expect(field('Height').value).toBe('170');
    expect(field('Waist').value).toBe('76.2');
    await userEvent.type(field('Hips'), '90');
    await expectSavedAmongOthers(fetchMock, { hips: 90, waist: 76.2, measurementsUnit: 'cm' });
  });

  it('leaves typed details from before unpicked', async () => {
    const fetchMock = await openProfile('Attributes', { 'GET /api/user/profile': { body: { ...SAVED, hairTexture: 'Curly - 2C' } } });
    expect(screen.queryByText('Curly - 2C')).toBeNull();
    await pick('Wavy');
    await expectSaved(fetchMock, { hairTexture: 'Wavy' });
  });

  it('saves how long hair may take, and what it is like to style, also in words', async () => {
    const fetchMock = await openProfile('Attributes');
    await pick('As little as possible');
    await toggle('Gets frizzy');
    await toggle('Other');
    await userEvent.type(field('What is your hair like to style? Other'), 'big');
    await expectSaved(fetchMock, { hairTime: 'As little as possible', hairNotes: ['Gets frizzy', 'big'] });
  });

  it('asks for the type of hair only after its texture, and keeps the texture when the type is cleared', async () => {
    const fetchMock = await openProfile('Attributes', { 'GET /api/user/profile': { body: { ...SAVED, hairTexture: 'Wavy 2C' } } });
    expect(isPicked('Wavy')).toBe(true);
    expect(isPicked('2C')).toBe(true);
    await pick('Straight');
    expect(screen.queryByRole('group', { name: 'Which type?' })).toBeNull();
    await pick('Curly');
    await pick('3B');
    await expectSavedAmongOthers(fetchMock, { hairTexture: 'Curly 3B' });
    await userEvent.click(screen.getByRole('button', { name: 'Clear which type?' }));
    expect(isPicked('Curly')).toBe(true);
    expect(isPicked('3B')).toBe(false);
  });

  it('saves how long the hair is', async () => {
    const fetchMock = await openProfile('Attributes');
    await pick('Shoulder length');
    await expectSaved(fetchMock, { hairLength: 'Shoulder length' });
  });

  it('saves the city once it is typed, and says next to it when it is refused', async () => {
    const fetchMock = await openProfile('Comfort', {
      'POST /api/user/profile': { status: 400, body: { error: "We couldn't find that city." } },
    });
    await userEvent.type(field('City'), 'Portlnd');
    await userEvent.tab();
    expect((await screen.findByRole('alert')).textContent).toBe("We couldn't find that city.");
    expect(sentChanges(fetchMock)).toEqual([{ city: 'Portlnd' }]);

    const workingFetch = stubServer({ 'POST /api/user/profile': { body: SAVED } });
    await userEvent.clear(field('City'));
    await userEvent.type(field('City'), 'Portland{Enter}');
    await screen.findByText('Saved');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sentChanges(workingFetch)).toEqual([{ city: 'Portland' }]);
  });

  it('says so when a change was not saved, and sends it again with the next one', async () => {
    const failing = { 'POST /api/user/profile': { status: 500, body: { error: 'Failed to update user profile' } } };
    await openProfile('Attributes', failing);
    await pick('Tan');
    await screen.findByText("We couldn't save your last change.");
    expect(screen.queryByText('Saved')).toBeNull();

    const fetchMock = stubServer({ 'POST /api/user/profile': { body: SAVED } });
    await pick('Cool');
    await screen.findByText('Saved');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sentChanges(fetchMock)).toEqual([{ skinColor: 'Tan', skinUndertone: 'Cool' }]);
  });

  it('tries again when asked', async () => {
    await openProfile('Attributes', { 'POST /api/user/profile': { status: 500, body: {} } });
    await pick('Tan');
    const retry = await screen.findByRole('button', { name: 'Try again' });
    const fetchMock = stubServer({ 'POST /api/user/profile': { body: SAVED } });
    await userEvent.click(retry);
    await screen.findByText('Saved');
    expect(sentChanges(fetchMock)).toEqual([{ skinColor: 'Tan' }]);
  });

  it('waits for one save to end before the next, so that neither is lost', async () => {
    let finishFirst = (_response: Response) => {};
    const firstReply = new Promise<Response>(resolve => { finishFirst = resolve; });
    const fetchMock = await openProfile('Attributes', { 'POST /api/user/profile': firstReply });
    await pick('Tan');
    await vi.waitFor(() => expect(sentChanges(fetchMock)).toHaveLength(1));
    await pick('Cool');
    await new Promise(resolve => setTimeout(resolve, 700));
    expect(sentChanges(fetchMock)).toHaveLength(1);
    finishFirst(new Response('{}'));
    await vi.waitFor(() => expect(sentChanges(fetchMock)).toEqual([{ skinColor: 'Tan' }, { skinUndertone: 'Cool' }]));
  });

  it('saves a change made just before leaving the page', async () => {
    const fetchMock = await openProfile('Attributes');
    await pick('Tan');
    cleanup();
    await vi.waitFor(() => expect(sentChanges(fetchMock)).toEqual([{ skinColor: 'Tan' }]), { timeout: 300 });
  });

  it('says so when the profile fails to load, instead of showing empty answers', async () => {
    const replies: Parameters<typeof stubServer>[0] = { ...NO_RULES, 'GET /api/user/profile': { status: 500, body: {} } };
    stubServer(replies);
    render(<ProfilePage apiUrl="http://api.test" />, { wrapper: ServerData });
    await screen.findByText(/couldn't load your profile/);
    expect(screen.queryByRole('tab')).toBeNull();

    replies['GET /api/user/profile'] = { body: SAVED };
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('tab', { name: 'Style' });
  });
});
