import request from 'supertest';
import sharp from 'sharp';
import { Response } from 'undici';
import { OUTFIT_PICTURE } from '../aiConfig';
import { app } from '../app';
import * as db from '../database';
import { database } from '../database/connection';
import type { WardrobeItem } from '../domain';
import { safeFetch } from '../security/urlGuard';
import * as storage from '../supabaseStorage';
import { fakeEditImage, fakeGenerateImage, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

jest.mock('../supabaseStorage');
jest.mock('../security/urlGuard', () => ({ ...jest.requireActual('../security/urlGuard'), safeFetch: jest.fn() }));
const { deletePrivatePhoto, isSupabaseConfigured, savePrivatePhoto, signPrivatePhotos } = jest.mocked(storage);

const openAddress = jest.mocked(safeFetch);

const PICTURE = { data: [{ b64_json: Buffer.from('a picture').toString('base64') }] };

let auth: TestAuth;
let user: TestUser;
let stored: Set<string>;
let photo: Buffer;

const call = (method: 'get' | 'post' | 'put' | 'delete', url: string, caller = user) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(caller.id)}`);
const visualize = (body: object, caller = user) => call('post', '/api/outfits/picture', caller).send(body);
const listLinks = async (): Promise<string[]> =>
  (await call('get', '/api/outfits/pictures')).body.pictures.map(({ imageUrl }: { imageUrl: string }) => imageUrl);
const promptSent = (): string => fakeGenerateImage.mock.calls[0][0].prompt;

const addItem = async (id: string, category: string, details: Partial<WardrobeItem>) => {
  const item = { id: `${id}-${user.id}`, title: id, category, createdAt: '2026-01-01', ...details };
  await db.insertItem(item, user.id);
  return item.id;
};
const addTop = () => addItem('Silk blouse', 'Tops', { colors: ['navy'], fabrics: ['silk'] });
const addSkirt = () => addItem('Pleated skirt', 'Bottoms', { colors: ['gray'], description: 'Short, with a belt.' });

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
  photo = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'white' } }).jpeg().toBuffer();
});

beforeEach(async () => {
  user = await createTestUser('PictureTester');
  stored = new Set();
  process.env.OPENAI_API_KEY = 'fake';
  isSupabaseConfigured.mockReturnValue(true);
  savePrivatePhoto.mockImplementation(async (_picture, fileName) => void stored.add(fileName));
  deletePrivatePhoto.mockImplementation(async fileName => void stored.delete(fileName));
  signPrivatePhotos.mockImplementation(
    async fileNames => new Map(fileNames.filter(name => stored.has(name)).map(name => [name, `https://signed/${name}`]))
  );
  fakeGenerateImage.mockResolvedValue(PICTURE);
  fakeEditImage.mockResolvedValue(PICTURE);
  openAddress.mockReset();
  openAddress.mockImplementation(async () => new Response(new Uint8Array(photo)));
});

afterEach(async () => {
  resetFakeAI();
  process.env.OPENAI_API_KEY = '';
  delete process.env.OUTFIT_PICTURES_PER_DAY;
  await cleanupTestUser(user.id);
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

it('draws an outfit once, and opens the saved picture after that, whatever the order of the pieces', async () => {
  const [top, skirt] = [await addTop(), await addSkirt()];

  const { status, body: first } = await visualize({ itemIds: [top, skirt] });
  const { body: second } = await visualize({ itemIds: [skirt, top] });

  expect(status).toBe(200);
  expect(first).toEqual({ imageUrl: `https://signed/${[...stored][0]}`, isOutdated: false, drawnFromPhotos: [] });
  expect(second).toEqual(first);
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
});

it('pays once when the same outfit is asked for twice at the same time', async () => {
  const itemIds = [await addTop(), await addSkirt()];

  await Promise.all([visualize({ itemIds }), visualize({ itemIds })]);

  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  expect(stored.size).toBe(1);
});

it('describes every piece, and mentions outerwear only when there is some', async () => {
  const itemIds = [await addTop(), await addSkirt()];
  await visualize({ itemIds });

  expect(promptSent()).toContain('- Silk blouse (Tops): navy, silk.');
  expect(promptSent()).toContain('- Pleated skirt (Bottoms): gray. Short, with a belt.');
  expect(promptSent()).toContain('no coat or jacket');

  fakeGenerateImage.mockClear();
  const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], fit: 'oversized' });
  await visualize({ itemIds: [...itemIds, coat] });
  expect(promptSent()).toContain('Leave the outerwear open');
});

it.each<[string, Partial<WardrobeItem>, string | undefined]>([
  ['Gray dungarees', { subCategory: 'Overalls' }, 'pants with a bib'],
  ['Puffer pants', { subCategory: 'Pants' }, 'thickly padded'],
  ['Wool trousers', { subCategory: 'Pants' }, undefined],
])('says what sets %s apart from plain pants', async (title, details, note) => {
  await visualize({ itemIds: [await addItem(title, 'Bottoms', { colors: ['gray'], fit: 'relaxed', ...details })] });

  const [line] = promptSent().split('\n').filter(text => text.startsWith(`- ${title}`));
  if (note) {
    expect(line).toContain(note);
  } else {
    expect(line).toBe(`- ${title} (Bottoms, Pants): gray, relaxed.`);
  }
});

it('describes the flare of pants, but not for bootcut or wide legs', async () => {
  for (const silhouettes of [['flared-leg'], ['flared-leg', 'bootcut'], ['wide-leg']] as WardrobeItem['silhouettes'][]) {
    await visualize({ itemIds: [await addItem(`Pants ${silhouettes}`, 'Bottoms', { subCategory: 'Pants', colors: ['black'], silhouettes })] });
  }

  const showsFlare = fakeGenerateImage.mock.calls.map(([{ prompt }]) => prompt.includes('flared like bell-bottoms'));
  expect(showsFlare).toEqual([true, false, false]);
});

it('shows pants under a skirt, unless the skirt is long enough to hide them', async () => {
  const pants = await addItem('Wool trousers', 'Bottoms', { subCategory: 'Pants', colors: ['black'], fit: 'slim' });
  const midi = await addItem('Midi skirt', 'Bottoms', { subCategory: 'Skirt', colors: ['gray'], silhouettes: ['midi'] });
  const maxi = await addItem('Maxi skirt', 'Bottoms', { subCategory: 'Skirt', colors: ['gray'], silhouettes: ['maxi'] });
  for (const itemIds of [[pants, midi], [pants, maxi], [midi]]) {
    await visualize({ itemIds });
  }

  const showsPants = fakeGenerateImage.mock.calls.map(([{ prompt }]) => prompt.includes('Two bottoms are worn together'));
  expect(showsPants).toEqual([true, false, false]);
});

it('names the pieces that need more details, and pays nothing', async () => {
  const hat = await addItem('Mystery hat', 'Accessories', { colors: ['other'], description: 'A hat.' });
  const belt = await addItem('Plain belt', 'Accessories', { colors: ['black'], fabrics: ['other'] });

  const { status, body } = await visualize({ itemIds: [await addTop(), hat, belt] });

  expect(status).toBe(422);
  expect(body.error).toContain('Mystery hat, Plain belt');
  expect(fakeGenerateImage).not.toHaveBeenCalled();
});

it('keeps the old picture after an item changes, until a new one is asked for', async () => {
  const itemIds = [await addTop()];
  await visualize({ itemIds });
  const [oldPicture] = stored;
  await call('put', `/api/items/${itemIds[0]}`).send({ colors: ['red'] });

  expect((await visualize({ itemIds })).body).toEqual({ imageUrl: `https://signed/${oldPicture}`, isOutdated: true, drawnFromPhotos: [] });
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);

  const { body } = await visualize({ itemIds, redraw: true });
  expect(body.isOutdated).toBe(false);
  expect(body.imageUrl).not.toContain(oldPicture);
  expect((await visualize({ itemIds })).body.imageUrl).toBe(body.imageUrl);
  expect(await listLinks()).toEqual([body.imageUrl]);
  expect(stored).toContain(oldPicture);
});

it('keeps the old picture when a new one cannot be made', async () => {
  const itemIds = [await addTop()];
  await visualize({ itemIds });
  fakeGenerateImage.mockRejectedValue(new Error('down'));

  expect((await visualize({ itemIds, redraw: true })).status).toBe(503);
  expect((await visualize({ itemIds })).status).toBe(200);
});

it('keeps the pictures of an item that is deleted, to grade later', async () => {
  const itemIds = [await addTop(), await addSkirt()];
  const { body } = await visualize({ itemIds });

  await call('delete', `/api/items/${itemIds[0]}`);

  expect(await listLinks()).toEqual([body.imageUrl]);
});

it('records what each picture was made with', async () => {
  process.env.RENDER_GIT_COMMIT = 'abc123';
  await visualize({ itemIds: [await addTop()] });
  delete process.env.RENDER_GIT_COMMIT;

  const rows = await database.query('SELECT prompt, model, app_version FROM outfit_pictures WHERE user_id = $1', [user.id]);
  expect(rows).toEqual([{ prompt: promptSent(), model: OUTFIT_PICTURE.model, app_version: 'abc123' }]);
});

it('shows the picture with the saved outfit, and draws nothing for outfits without one', async () => {
  const [top, skirt] = [await addTop(), await addSkirt()];
  await visualize({ itemIds: [top, skirt] });
  await call('post', '/api/outfits/save').send({ itemIds: [skirt, top] });
  await call('post', '/api/outfits/save').send({ itemIds: [skirt] });

  const { body: outfits } = await request(app).get('/api/outfits/saved').set('Authorization', `Bearer ${auth.token(user.id)}`);

  const pictureOf = (itemIds: string[]) =>
    outfits.find((outfit: { itemIds: string[] }) => outfit.itemIds.length === itemIds.length).pictureUrl;
  expect(pictureOf([skirt, top])).toBe(`https://signed/${[...stored][0]}`);
  expect(pictureOf([skirt])).toBeUndefined();
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
});

it("lists the user's own pictures and how many new ones are left today, and draws nothing", async () => {
  process.env.OUTFIT_PICTURES_PER_DAY = '3';
  const [top, skirt] = [await addTop(), await addSkirt()];
  expect((await call('get', '/api/outfits/pictures')).body).toEqual({ pictures: [], remaining: 3, figure: 'mannequin' });
  await visualize({ itemIds: [top, skirt] });
  fakeGenerateImage.mockClear();
  const other = await createTestUser('Stranger');

  const { body } = await call('get', '/api/outfits/pictures');

  expect(body).toEqual({
    pictures: [{ itemIds: [top, skirt].sort(), imageUrl: `https://signed/${[...stored][0]}` }],
    remaining: 2,
    figure: 'mannequin',
  });
  expect((await call('get', '/api/outfits/pictures', other)).body).toEqual({ pictures: [], remaining: 3, figure: 'mannequin' });
  expect(fakeGenerateImage).not.toHaveBeenCalled();
  await cleanupTestUser(other.id);
});

it('stops new pictures at the daily limit, and still opens saved ones', async () => {
  process.env.OUTFIT_PICTURES_PER_DAY = '1';
  const [top, skirt] = [await addTop(), await addSkirt()];
  await visualize({ itemIds: [top] });

  expect((await visualize({ itemIds: [skirt] })).status).toBe(429);
  expect((await visualize({ itemIds: [top] })).status).toBe(200);
});

it("goes by a person's own daily limit when they have one", async () => {
  process.env.OUTFIT_PICTURES_PER_DAY = '1';
  await db.getUserData(user.id); // Makes the row
  await database.query('UPDATE user_data SET pictures_per_day = 2 WHERE user_id = $1', [user.id]);
  const [top, skirt] = [await addTop(), await addSkirt()];
  await visualize({ itemIds: [top] });

  expect((await call('get', '/api/outfits/pictures')).body.remaining).toBe(1);
  expect((await visualize({ itemIds: [skirt] })).status).toBe(200);
  expect((await visualize({ itemIds: [top, skirt] })).status).toBe(429);
});

it("refuses items from someone else's wardrobe, and an empty outfit", async () => {
  const itemIds = [await addTop()];
  await visualize({ itemIds });
  const other = await createTestUser('Stranger');

  expect((await visualize({ itemIds }, other)).status).toBe(400);
  expect((await visualize({})).status).toBe(400);
  await cleanupTestUser(other.id);
});

describe('items with a photo', () => {
  const addBoots = () =>
    addItem('Combat boots', 'Shoes', { imageUrl: 'private-photo:boots.jpg', description: 'With a zip.' });

  beforeEach(() => stored.add('boots.jpg'));

  it('sends the photo in place of the written details, and says which pieces it shows', async () => {
    const { body } = await visualize({ itemIds: [await addTop(), await addBoots()] });

    expect(body).toMatchObject({ isOutdated: false, drawnFromPhotos: ['Combat boots'] });
    expect(openAddress.mock.calls.map(([url]) => url)).toEqual(['https://signed/boots.jpg']);
    const [{ prompt, images }] = fakeEditImage.mock.calls[0];
    expect(images).toEqual([{ image_url: expect.stringMatching(/^data:image\/jpeg;base64,/) }]);
    expect(prompt).toContain('- Combat boots (Shoes): the item in input image 1.');
    expect(prompt).not.toContain('With a zip');
    expect(prompt).toContain('- Silk blouse (Tops): navy, silk.');
  });

  it('draws from the details when the photo cannot be opened, and offers a new picture', async () => {
    openAddress.mockImplementation(async () => new Response('gone', { status: 404 }));
    const boots = await addItem('Boots', 'Shoes', { imageUrl: 'https://shop.test/a.jpg', colors: ['black'], fit: 'slim' });

    const { body } = await visualize({ itemIds: [boots] });

    expect(body).toMatchObject({ isOutdated: true, drawnFromPhotos: [] });
    expect(promptSent()).toContain('- Boots (Shoes): black, slim.');
    expect(fakeEditImage).not.toHaveBeenCalled();
  });

  it('asks for details when the only thing known is a photo that cannot be opened', async () => {
    openAddress.mockRejectedValue(new Error('blocked'));

    expect((await visualize({ itemIds: [await addBoots()] })).status).toBe(422);
  });

  it('offers a new picture when a photo is added later', async () => {
    const itemIds = [await addTop()];
    await visualize({ itemIds });
    stored.add('blouse.jpg');
    await db.updateItem(itemIds[0], { imageUrl: 'private-photo:blouse.jpg' });

    expect((await visualize({ itemIds })).body.isOutdated).toBe(true);
    expect((await visualize({ itemIds, redraw: true })).body).toMatchObject({
      isOutdated: false,
      drawnFromPhotos: ['Silk blouse'],
    });
  });
});

describe('the body of the person', () => {
  const saveProfile = (profile: object) => call('post', '/api/user/profile').send(profile);
  const addMidi = (details: Partial<WardrobeItem> = {}) =>
    addItem('Wool skirt', 'Bottoms', { subCategory: 'Skirt', colors: ['navy'], silhouettes: ['column'], measurements: { length: 28 }, ...details });
  const promptFor = async (itemIds: string[]) => {
    fakeGenerateImage.mockClear();
    await visualize({ itemIds, redraw: true });
    return promptSent();
  };

  it('gives the mannequin the height, weight and shape in the profile', async () => {
    const itemIds = [await addTop()];
    expect(await promptFor(itemIds)).not.toContain('has the body of the person');

    await saveProfile({ height: 62, weight: 128, bodyShape: 'Hips wider than shoulders' });
    expect(await promptFor(itemIds)).toContain('5 feet 2 inches tall, about 130 lb, hips wider than shoulders.');

    await saveProfile({ height: 178, heightUnit: 'cm', weight: 68, weightUnit: 'kg', bodyShape: null });
    expect(await promptFor(itemIds)).toContain('5 feet 10 inches tall, about 150 lb.');
  });

  it('sends an outline of the body after the photos once the measurements for it are known', async () => {
    stored.add('skirt.jpg');
    const itemIds = [await addMidi({ imageUrl: 'private-photo:skirt.jpg' })];
    await saveProfile({ height: 62, chest: 35, waist: 28 });
    await visualize({ itemIds });
    await saveProfile({ hips: 96.5, waist: 71, chest: 89, measurementsUnit: 'cm' });
    await visualize({ itemIds, redraw: true });

    const [[withoutHips], [withHips]] = fakeEditImage.mock.calls;
    expect(withoutHips.images).toHaveLength(1);
    expect(withoutHips.prompt).not.toContain('outline');
    expect(withHips.images).toEqual([
      { image_url: expect.stringMatching(/^data:image\/jpeg;base64,/) },
      { image_url: expect.stringMatching(/^data:image\/png;base64,/) },
    ]);
    expect(withHips.prompt).toContain('chest 35 inches around, waist 28 inches around, hips 38 inches around.');
    expect(withHips.prompt).toContain('The last input image is not clothing. It is the outline of this mannequin');
  });

  it('ends the same skirt lower on a short person than on a tall one', async () => {
    const itemIds = [await addMidi()];
    await saveProfile({ height: 62 });
    expect(await promptFor(itemIds)).toContain('ends at mid-calf');

    await saveProfile({ height: 70 });
    expect(await promptFor(itemIds)).toContain('ends at the top of the calves, a little below the knees');
  });

  it.each<[string, Partial<WardrobeItem>, string | undefined]>([
    ['goes by the words when there are no inches', { silhouettes: ['knee-length'], measurements: {} }, 'just below the knees'],
    ['goes by the words when the inches contradict them', { silhouettes: ['maxi'], measurements: { length: 24 } }, 'at the top of the shoes'],
    ['uses the inseam of pants', { subCategory: 'Pants', silhouettes: ['full-length'], measurements: { inseam: 26 } }, 'at the ankles'],
    ['says nothing about a cropped jacket', { category: 'Outerwear', subCategory: 'Jacket', silhouettes: ['cropped'], measurements: { length: 20 } }, undefined],
    ['says nothing about long earrings', { category: 'Accessories', subCategory: undefined, silhouettes: ['long'], measurements: {} }, undefined],
    ['says nothing when the length is unknown', { measurements: {} }, undefined],
  ])('%s', async (_name, details, place) => {
    await saveProfile({ height: 62 });

    const prompt = await promptFor([await addMidi(details)]);

    if (place) {
      expect(prompt).toContain(`On this person it ends ${place}.`);
    } else {
      expect(prompt).not.toContain('On this person');
    }
  });

  it('says that a long top hangs over the pants, but not that a shorter one does', async () => {
    await saveProfile({ height: 62 });
    const pants = await addItem('Jeans', 'Bottoms', { subCategory: 'Jeans', colors: ['blue'], fabrics: ['denim'] });
    const promptWithTop = async (inches: number) =>
      promptFor([pants, await addItem(`Shirt ${inches}`, 'Tops', { colors: ['white'], fabrics: ['cotton'], measurements: { length: inches } })]);

    expect(await promptWithTop(32)).toContain('hangs over the pants');
    expect(await promptWithTop(26)).toContain('hangs over the pants');
    expect(await promptWithTop(22)).not.toContain('hangs over the pants');
  });

  it('ends the same pants higher on someone with longer legs', async () => {
    const itemIds = [await addMidi({ subCategory: 'Pants', silhouettes: ['full-length'], measurements: { inseam: 26 } })];
    await saveProfile({ height: 62, inseam: 28 });
    expect(await promptFor(itemIds)).toContain('ends at the ankles');

    await saveProfile({ inseam: 31 });
    expect(await promptFor(itemIds)).toContain('ends at the lower calf');
  });

  it('says where a piece ends when its photo is sent too', async () => {
    stored.add('skirt.jpg');
    await saveProfile({ height: 62 });

    await visualize({ itemIds: [await addMidi({ imageUrl: 'private-photo:skirt.jpg' })] });

    expect(fakeEditImage.mock.calls[0][0].prompt).toContain('the item in input image 1. On this person it ends at mid-calf.');
  });

  it('offers a new picture when the body details change, but not for a pound or two', async () => {
    const itemIds = [await addTop()];
    await saveProfile({ height: 65, weight: 140 });
    await visualize({ itemIds });

    await saveProfile({ weight: 142 });
    expect((await visualize({ itemIds })).body.isOutdated).toBe(false);

    await saveProfile({ bodyShape: 'Shoulders wider than hips' });
    expect((await visualize({ itemIds })).body.isOutdated).toBe(true);
    expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  });
});

describe('the hair of the person', () => {
  const saveHair = (hair: object) => call('post', '/api/user/profile').send(hair);

  it.each([
    [{ hairColor: 'Dark brown', hairTexture: 'Curly 3B', hairLength: 'Long' }, 'dark brown, curly (type 3B), long, down to the chest.'],
    [{ hairColor: 'Black', hairTexture: 'Curly - 2C' }, 'black, curly (type 2C).'],
    [{ hairLength: 'Chin length' }, 'chin length.'],
    [{ hairColor: 'Gray', hairLength: 'Very short' }, 'gray, very short, cropped close to the head'],
  ])('goes on the mannequin: %j', async (hair, words) => {
    await saveHair(hair);
    await visualize({ itemIds: [await addTop()] });

    expect(promptSent()).toContain(`natural, realistic hair: ${words}`);
    expect(promptSent()).not.toContain('no face or hair');
  });

  it('is left out when the profile does not say, and offers a new picture once it does', async () => {
    const itemIds = [await addTop()];
    await visualize({ itemIds });
    expect(promptSent()).toContain('no face or hair');

    await saveHair({ hairTexture: 'Wavy' });
    expect((await visualize({ itemIds })).body.isOutdated).toBe(true);
  });
});

describe("the stylist's suggestions", () => {
  const show = (itemIds: string[], ...stylingSuggestions: string[]) =>
    db.insertShownOutfits(user.id, [{ itemIds, stylingSuggestions, justification: 'The skirt balances the top.' }]);

  it('are followed in the picture, for exactly those pieces in any order', async () => {
    const [top, skirt] = [await addTop(), await addSkirt()];
    await show([top, skirt], 'Tuck in the blouse.');

    await visualize({ itemIds: [skirt, top] });
    await visualize({ itemIds: [top] });

    const [[together], [alone]] = fakeGenerateImage.mock.calls;
    expect(together.prompt).toContain('The stylist said about this outfit: "The skirt balances the top. Tuck in the blouse."');
    expect(alone.prompt).not.toContain('The stylist said');
  });

  it('turn a shirt back to front, also when its photo shows the buttons', async () => {
    stored.add('shirt.jpg');
    const shirt = await addItem('White shirt', 'Tops', { subCategory: 'Button-Ups', imageUrl: 'private-photo:shirt.jpg' });
    const [skirt, blouse] = [await addSkirt(), await addTop()];
    await db.insertShownOutfits(user.id, [
      { itemIds: [shirt, skirt, blouse], justification: 'The back-to-front shirt is a surprise.', stylingSuggestions: [] },
    ]);

    await visualize({ itemIds: [shirt, skirt, blouse] });
    await visualize({ itemIds: [shirt, skirt] });

    const [[backToFront], [usual]] = fakeEditImage.mock.calls;
    expect(backToFront.prompt).toContain('- White shirt (Tops, Button-Ups): the item in input image 1. It is worn back to front');
    expect(backToFront.prompt.match(/It is worn back to front/g)).toHaveLength(1);
    expect(usual.prompt).not.toContain('back to front');
  });

  it('turn only the piece with buttons back to front', async () => {
    const itemIds = [
      await addItem('Wool cardigan', 'Tops', { subCategory: 'Sweaters', colors: ['red'], fit: 'slim' }),
      await addItem('Wool sweater', 'Tops', { subCategory: 'Sweaters', colors: ['navy'], fit: 'slim' }),
    ];
    await show(itemIds, 'Wear the cardigan backwards over the sweater.');

    await visualize({ itemIds });

    expect(promptSent()).toContain('- Wool cardigan (Tops, Sweaters): red, slim. It is worn back to front');
    expect(promptSent()).toMatch(/- Wool sweater \(Tops, Sweaters\): navy, slim\.$/m);
  });

  it('say how a piece is worn on its own line, also when its photo shows it the usual way', async () => {
    stored.add('shirt.jpg');
    const shirt = await addItem('White shirt', 'Tops', { silhouettes: ['cropped'], imageUrl: 'private-photo:shirt.jpg' });
    const itemIds = [shirt, await addTop(), await addItem('Wool coat', 'Outerwear', { colors: ['black'], fabrics: ['wool'] })];
    await visualize({ itemIds });
    const worn = [{ itemId: shirt, how: 'Tie it around your waist by its sleeves.' }];
    await db.insertShownOutfits(user.id, [{ itemIds, stylingSuggestions: [], worn }]);

    expect((await visualize({ itemIds })).body.isOutdated).toBe(true);
    await visualize({ itemIds, redraw: true });

    const [[usual], [tied]] = fakeEditImage.mock.calls;
    expect(usual.prompt).toContain('the item in input image 1. It is cropped');
    expect(usual.prompt).toContain('so that the pieces under it can be seen.');
    expect(tied.prompt).toMatch(/- White shirt .*input image 1\. On this mannequin it is worn like this.*: Tie it around your waist by its sleeves\. It may cover other pieces\.$/m);
    expect(tied.prompt).toContain('unless a note on a piece says that it is closed or worn over it');
  });

  it.each([
    ['Fasten only the top three buttons and leave the lower buttons undone', true],
    ['Close only its highest button so that it falls open', true],
    ['Leave the top two buttons undone', false],
  ])('close a shirt on the chest only when they say so: %s', async (how, isClosed) => {
    const shirt = await addItem('White shirt', 'Tops', { colors: ['white'], fabrics: ['linen'] });
    await db.insertShownOutfits(user.id, [{ itemIds: [shirt], stylingSuggestions: [], worn: [{ itemId: shirt, how }] }]);

    await visualize({ itemIds: [shirt] });

    expect(promptSent().includes('meet and overlap on the chest')).toBe(isClosed);
  });

  const visualizeWorn = async (itemId: string, how: string) => {
    await db.insertShownOutfits(user.id, [{ itemIds: [itemId], stylingSuggestions: [], worn: [{ itemId, how }] }]);
    await visualize({ itemIds: [itemId] });
  };

  it('take a coat that is tied at the waist off the shoulders', async () => {
    const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], fabrics: ['wool'] });
    await visualizeWorn(coat, 'Tie it around your waist by its sleeves');
    expect(promptSent()).toContain('Nothing of it is on the shoulders');
  });

  it('show the bare side when only one arm is in a sleeve', async () => {
    const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], fabrics: ['wool'] });
    await visualizeWorn(coat, 'Put only one arm through the sleeve and belt the other side under your free arm');
    expect(promptSent()).toContain('It covers only one shoulder and one arm.');
  });

  it.each([
    ['Wear it high on the ribs over the closed wool coat', true],
    ['Wear it high on the ribs over the dress', false],
    ['Buckle it closed under the wool coat', false],
  ])('close the coat when something goes over it closed: %s', async (how, isClosed) => {
    const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], fabrics: ['wool'] });
    const belt = await addItem('Skinny belt', 'Accessories', { colors: ['black'], fabrics: ['leather'] });
    const itemIds = [coat, belt];
    await db.insertShownOutfits(user.id, [{ itemIds, stylingSuggestions: [], worn: [{ itemId: belt, how }] }]);

    await visualize({ itemIds });

    expect(/- Wool coat .*It is closed: .*On the outside of it, never under it, is the Skinny belt\./.test(promptSent())).toBe(isClosed);
    expect(promptSent().includes('Leave the outerwear open')).toBe(!isClosed);
  });

  it('cover the sleeves under a coat with its own, unless it has none or is not put on', async () => {
    const top = await addTop();
    const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], silhouettes: ['long-sleeve'] });
    const vest = await addItem('Down vest', 'Outerwear', { colors: ['black'], silhouettes: ['sleeveless'] });
    const ownSleeves = 'Both arms are in its own long sleeves';

    await visualize({ itemIds: [top, coat] });
    expect(fakeGenerateImage.mock.lastCall?.[0].prompt).toMatch(new RegExp(`- Wool coat .*${ownSleeves}`));
    expect(fakeGenerateImage.mock.lastCall?.[0].prompt).toMatch(/- Silk blouse .*Its sleeves are inside the sleeves of the Wool coat/);

    await visualize({ itemIds: [top, vest] });
    expect(fakeGenerateImage.mock.lastCall?.[0].prompt).not.toContain(ownSleeves);

    await visualizeWorn(coat, 'Tie it around your waist by its sleeves');
    expect(fakeGenerateImage.mock.lastCall?.[0].prompt).not.toContain(ownSleeves);
  });

  it('keep the long sleeve of a top on the arm that a shirt over it leaves out', async () => {
    const ribbed = await addItem('Ribbed top', 'Tops', { colors: ['black'], silhouettes: ['long-sleeve'] });
    const tee = await addItem('Baby tee', 'Tops', { colors: ['black'], silhouettes: ['short-sleeve'] });
    const shirt = await addItem('White shirt', 'Tops', { colors: ['white'], silhouettes: ['long-sleeve'] });
    const worn = [{ itemId: shirt, how: 'Put only one arm in and button the other side under your arm' }];
    await db.insertShownOutfits(user.id, [
      { itemIds: [ribbed, shirt], stylingSuggestions: [], worn },
      { itemIds: [tee, shirt], stylingSuggestions: [], worn },
    ]);
    const isNotBare = 'An arm that is outside of another piece is not bare';

    await visualize({ itemIds: [ribbed, shirt] });
    expect(fakeGenerateImage.mock.lastCall?.[0].prompt).toMatch(new RegExp(`- Ribbed top .*${isNotBare}`));

    await visualize({ itemIds: [tee, shirt] });
    expect(fakeGenerateImage.mock.lastCall?.[0].prompt).not.toContain(isNotBare);
  });

  it('close only the coat when there is a blazer under it', async () => {
    const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], fabrics: ['wool'] });
    const blazer = await addItem('Leather blazer', 'Outerwear', { colors: ['black'], fabrics: ['leather'] });
    const belt = await addItem('Skinny belt', 'Accessories', { colors: ['black'], fabrics: ['leather'] });
    const itemIds = [coat, blazer, belt];
    const stylingSuggestions = ['Layers, from the inside out: Leather blazer, then Wool coat.'];
    await db.insertShownOutfits(user.id, [{ itemIds, stylingSuggestions, worn: [{ itemId: belt, how: 'Buckle it over the closed coat' }] }]);

    await visualize({ itemIds });

    expect(promptSent()).toMatch(/- Wool coat .*It is closed/);
    expect(promptSent()).not.toMatch(/- Leather blazer .*It is closed/);
  });

  it('do not keep the bib of overalls on the chest when it is folded down', async () => {
    const overalls = await addItem('Gray overalls', 'Bottoms', { subCategory: 'Overalls', colors: ['gray'], fit: 'relaxed' });
    await visualizeWorn(overalls, 'Fold the bib down over your hips');
    expect(promptSent()).not.toContain('covers the chest');
  });

  it('keep a shirt closed under a tee that goes over it, and show what is under the shirt', async () => {
    const base = await addItem('Slim top', 'Tops', { colors: ['black'], fit: 'slim' });
    const shirt = await addItem('Linen shirt', 'Tops', { colors: ['white'], silhouettes: ['collared'] });
    const tee = await addItem('Baby tee', 'Tops', { colors: ['green'], fit: 'slim' });
    const stylingSuggestions = ['Layers, from the inside out: Slim top, then Linen shirt, then Baby tee.'];
    const itemIds = [base, shirt, tee];
    await db.insertShownOutfits(user.id, [{ itemIds, stylingSuggestions, worn: [{ itemId: tee, how: 'Wear it over the shirt' }] }]);

    await visualize({ itemIds });

    expect(promptSent()).toMatch(/- Slim top .*It is under the Linen shirt and the Baby tee\. It is seen/);
    expect(promptSent()).toMatch(/- Linen shirt .*It is under the Baby tee\. It is buttoned/);
    expect(promptSent()).not.toMatch(/- Baby tee .*It is under/);
  });

  it('offer a new picture when they change', async () => {
    const itemIds = [await addTop(), await addSkirt()];
    await visualize({ itemIds });
    await call('post', '/api/outfits/save').send({ itemIds, stylingSuggestions: ['Roll up the sleeves.'] });

    expect((await visualize({ itemIds })).body.isOutdated).toBe(true);
  });

  it('never tuck in a cropped top', async () => {
    await visualize({ itemIds: [await addItem('Baby tee', 'Tops', { colors: ['green'], silhouettes: ['cropped'] })] });

    expect(promptSent()).toContain('It is cropped, so it hangs loose at its own short length and is never tucked in.');
  });
});
