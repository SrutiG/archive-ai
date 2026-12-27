import fs from 'fs';
import path from 'path';
import request from 'supertest';
import sharp from 'sharp';
import { app } from '../app';
import * as db from '../database';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

let auth: TestAuth;
let user: TestUser;

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});
afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});
beforeEach(async () => {
  user = await createTestUser('photos');
});
afterEach(() => cleanupTestUser(user.id));

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#336699' } });

const upload = (bytes: Buffer, filename: string, contentType: string) =>
  request(app)
    .post('/api/items')
    .set('Authorization', `Bearer ${auth.token(user.id)}`)
    .field('title', 'Tee')
    .field('category', 'Tops')
    .attach('photo', bytes, { filename, contentType });

/** The bytes of the photo as anyone with its link would download it. */
async function storedPhoto(bytes: Buffer, filename: string, contentType: string): Promise<Buffer> {
  const response = await upload(bytes, filename, contentType);
  expect(response.status).toBe(201);
  const file = path.join(__dirname, '../../uploads', path.basename(response.body.imageUrl));
  const stored = fs.readFileSync(file);
  fs.rmSync(file);
  return stored;
}

const LOCATION = { IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 42/1 46/1', GPSLongitudeRef: 'W', GPSLongitude: '74/1 0/1 21/1' } };

describe('uploaded photos', () => {
  it.each(['jpeg', 'png', 'webp'] as const)('removes the location from a %s', async (format) => {
    const original = await picture(40, 20).toFormat(format).withExif(LOCATION).toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const stored = await sharp(await storedPhoto(original, `tee.${format}`, `image/${format}`)).metadata();
    expect(stored).toMatchObject({ format, width: 40, height: 20 });
    expect(stored.exif).toBeUndefined();
    expect(stored.xmp).toBeUndefined();
  });

  it('keeps a sideways phone photo the right way up', async () => {
    const sideways = await picture(40, 20).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const stored = await sharp(await storedPhoto(sideways, 'tee.jpg', 'image/jpeg')).metadata();
    expect(stored).toMatchObject({ width: 20, height: 40 });
    expect(stored.orientation).toBeUndefined();
  });

  it('makes a large photo smaller and keeps its shape', async () => {
    const large = await picture(4_000, 3_000).jpeg().toBuffer();
    const stored = await sharp(await storedPhoto(large, 'tee.jpg', 'image/jpeg')).metadata();
    expect(stored).toMatchObject({ width: 2_048, height: 1_536 });
  });

  it('keeps the color profile', async () => {
    const original = await picture(40, 20).jpeg().withIccProfile('p3').toBuffer();
    const stored = await sharp(await storedPhoto(original, 'tee.jpg', 'image/jpeg')).metadata();
    expect(stored.icc).toEqual((await sharp(original).metadata()).icc);
  });

  it('accepts an AVIF picture that a shop named .png', async () => {
    const stored = await storedPhoto(await picture(40, 20).avif().toBuffer(), 'jacket.png', 'image/png');
    expect((await sharp(stored).metadata()).format).toBe('webp');
  });

  it.each([
    ['a file that is not a picture', async () => Buffer.from('not really a photo')],
    ['an SVG named .png', async () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')],
    ['a small file with a huge picture in it', () => picture(9_000, 9_000).png().toBuffer()],
  ])('refuses %s', async (_name, makeFile) => {
    const response = await upload(await makeFile(), 'tee.png', 'image/png');
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/couldn't read that photo/);
  });
});
