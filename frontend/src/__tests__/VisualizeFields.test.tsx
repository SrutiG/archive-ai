import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ServerData from '../components/ServerData';
import VisualizeFields from '../components/VisualizeFields';
import { preparePhoto } from '../utils/preparePhoto';
import { stubServer } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../utils/preparePhoto', () => ({ preparePhoto: vi.fn(async (original: File) => original) }));

afterEach(cleanup);

const FULL_LENGTH = { id: 'photo-1', kind: 'full-length', imageUrl: 'https://signed/me.jpg' };
const DONE = { body: { message: 'Done' } };

const openFields = async (photos: object[], pictureCount = 0) => {
  const replies: Parameters<typeof stubServer>[0] = {
    'GET /api/user/photos': { body: { photos, pictureCount } },
    'POST /api/user/photos': DONE,
    'DELETE /api/user/photos/photo-1': DONE,
    'DELETE /api/user/photos/pictures': DONE,
  };
  const fetchMock = stubServer(replies);
  const onChange = vi.fn();
  render(<VisualizeFields profile={{}} onChange={onChange} apiUrl="http://api.test" />, { wrapper: ServerData });
  await screen.findByRole('group', { name: 'Show outfits on' });
  const requests = () => fetchMock.mock.calls.map(([url, options]) => `${options?.method} ${new URL(url).pathname}`);
  return { replies, requests, onChange };
};
const me = () => screen.getByRole<HTMLInputElement>('radio', { name: 'Me' });

describe('VisualizeFields', () => {
  it('offers to show outfits on the user only once there is a full-length photo', async () => {
    const { replies, requests } = await openFields([]);
    expect(screen.queryByRole('radio', { name: 'Me' })).toBeNull();
    expect(screen.getByText(/sent to OpenAI/)).toBeTruthy();

    replies['GET /api/user/photos'] = { body: { photos: [FULL_LENGTH], pictureCount: 0 } };
    await userEvent.upload(screen.getByLabelText('Full-length photo', { selector: 'input' }), new File(['x'], 'me.jpg', { type: 'image/jpeg' }));

    expect(await screen.findByRole('img', { name: 'Full-length photo 1' })).toHaveProperty('src', FULL_LENGTH.imageUrl);
    expect(requests()).toContain('POST /api/user/photos');
    me();
  });

  it('keeps the mannequin until the user picks themselves', async () => {
    const { onChange } = await openFields([FULL_LENGTH]);
    expect(me().checked).toBe(false);
    await userEvent.click(me());
    expect(onChange).toHaveBeenCalledWith({ visualizeOn: 'me' });
  });

  it('offers a mannequin that uses nothing about the user, also without photos', async () => {
    const { onChange } = await openFields([]);
    screen.getByText(/Uses your height/);
    await userEvent.click(screen.getByRole('radio', { name: 'A plain mannequin' }));
    expect(onChange).toHaveBeenCalledWith({ visualizeOn: 'plain-mannequin' });
  });

  it('deletes a photo', async () => {
    const { requests } = await openFields([FULL_LENGTH]);
    await userEvent.click(screen.getByRole('button', { name: 'Delete full-length photo 1' }));
    await vi.waitFor(() => expect(requests()).toContain('DELETE /api/user/photos/photo-1'));
  });

  it('adds several face photos at once, but no more than there is room for', async () => {
    const faces = ['a', 'b'].map(id => ({ id, kind: 'face', imageUrl: `https://signed/${id}.jpg` }));
    const { requests } = await openFields([FULL_LENGTH, ...faces]);
    const chosen = ['1.jpg', '2.jpg', '3.jpg'].map(name => new File(['x'], name, { type: 'image/jpeg' }));

    await userEvent.upload(screen.getByLabelText('Photos of your face', { selector: 'input' }), chosen);

    await vi.waitFor(() => expect(screen.queryByText('Saving...')).toBeNull());
    expect(requests().filter(request => request === 'POST /api/user/photos')).toHaveLength(2);
  });

  it('asks before it deletes the pictures of the user', async () => {
    const { requests } = await openFields([FULL_LENGTH], 3);
    await userEvent.click(screen.getByRole('button', { name: 'Delete the pictures of me' }));
    expect(requests()).not.toContain('DELETE /api/user/photos/pictures');
    await userEvent.click(screen.getByRole('button', { name: 'Delete 3 pictures' }));
    await vi.waitFor(() => expect(requests()).toContain('DELETE /api/user/photos/pictures'));
  });

  it('says so when the browser cannot open the photo', async () => {
    const { requests } = await openFields([]);
    vi.mocked(preparePhoto).mockRejectedValueOnce(new Error('unknown format'));
    await userEvent.upload(screen.getByLabelText('Photos of your face', { selector: 'input' }), new File(['x'], 'me.heic', { type: 'image/heic' }));
    expect(await screen.findByText(/couldn't open that photo/)).toBeTruthy();
    expect(requests()).not.toContain('POST /api/user/photos');
  });
});
