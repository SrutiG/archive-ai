import type { savePrivatePhoto } from '../supabaseStorage';

const PHOTO = Buffer.from('a photo');
const SAVED = () => Response.json({ Id: '1', Key: 'wardrobe-photos/outfit.webp' });
/** What Cloudflare sends when it loses the connection to the storage service: a page of text, not JSON. */
const DROPPED = () => new Response('error code: 520', { status: 520 });
const REFUSED = () => Response.json({ statusCode: '413', message: 'Too large' }, { status: 400 });

let save: typeof savePrivatePhoto;
let storageService: jest.SpyInstance;

beforeAll(async () => {
  process.env.SUPABASE_URL = 'https://storage.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake';
  ({ savePrivatePhoto: save } = await import('../supabaseStorage'));
});

beforeEach(() => {
  storageService = jest.spyOn(global, 'fetch');
  jest.spyOn(console, 'warn').mockImplementation();
});

afterEach(() => jest.restoreAllMocks());

const savePhoto = () => save(PHOTO, 'outfit.webp', 'image/webp');

it('saves a photo again when the storage service drops the request', async () => {
  storageService.mockResolvedValueOnce(DROPPED()).mockResolvedValueOnce(SAVED());

  await savePhoto();

  expect(storageService).toHaveBeenCalledTimes(2);
  const [address, { headers, body }] = storageService.mock.calls[1];
  expect(address).toBe('https://storage.test/storage/v1/object/wardrobe-photos/outfit.webp');
  expect(new Headers(headers).get('x-upsert')).toBe('true');
  expect(body).toEqual(PHOTO);
});

it('saves a photo again when the connection is lost', async () => {
  storageService.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(SAVED());

  await savePhoto();

  expect(storageService).toHaveBeenCalledTimes(2);
});

it('gives up when the storage service fails twice', async () => {
  storageService.mockImplementation(async () => DROPPED());

  await expect(savePhoto()).rejects.toMatchObject({ status: 520 });
  expect(storageService).toHaveBeenCalledTimes(2);
});

it('does not try again when the storage service refuses the photo', async () => {
  storageService.mockImplementation(async () => REFUSED());

  await expect(savePhoto()).rejects.toMatchObject({ message: 'Too large' });
  expect(storageService).toHaveBeenCalledTimes(1);
});
