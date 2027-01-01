import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SavedOutfitDialog from '../components/SavedOutfitDialog';
import { useOutfitPictures } from '../hooks/useOutfitPictures';
import ServerData from '../components/ServerData';
import VisualizeOutfit from '../components/VisualizeOutfit';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

const ROUTE = 'POST /api/outfits/picture';
const signed = (name: string) => `https://storage.test/${name}`;

const renderButton = () =>
  render(<VisualizeOutfit itemIds={['1', '2']} apiUrl="http://api.test" />, { wrapper: ServerData });
const visualize = async () => userEvent.click(screen.getByRole('button', { name: 'Visualize' }));
const shownPicture = async () => (await screen.findByRole<HTMLImageElement>('img', { name: /drawn by AI/ })).src;

afterEach(cleanup);

describe('VisualizeOutfit', () => {
  it('asks for a picture only when the button is pressed', async () => {
    const fetchMock = stubServer({ [ROUTE]: { body: { imageUrl: signed('a.webp'), isOutdated: false, drawnFromPhotos: [] } } });
    renderButton();
    expect(fetchMock).not.toHaveBeenCalled();

    await visualize();

    expect(await shownPicture()).toBe(signed('a.webp'));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ itemIds: ['1', '2'], redraw: false });
    expect(screen.queryByRole('button', { name: 'Update picture' })).toBeNull();
  });

  it('offers a new picture when an item changed since', async () => {
    const replies: Parameters<typeof stubServer>[0] = {
      [ROUTE]: { body: { imageUrl: signed('old.webp'), isOutdated: true, drawnFromPhotos: [] } },
    };
    const fetchMock = stubServer(replies);
    renderButton();
    await visualize();
    expect(await shownPicture()).toBe(signed('old.webp'));

    replies[ROUTE] = { body: { imageUrl: signed('new.webp'), isOutdated: false, drawnFromPhotos: [] } };
    await userEvent.click(screen.getByRole('button', { name: 'Update picture' }));

    await waitFor(async () => expect(await shownPicture()).toBe(signed('new.webp')));
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ redraw: true });
  });

  it('says which pieces were drawn from their photos', async () => {
    stubServer({ [ROUTE]: { body: { imageUrl: signed('a.webp'), isOutdated: false, drawnFromPhotos: ['Ankle Boots'] } } });
    renderButton();
    await visualize();

    await screen.findByText(/from your photos of: Ankle Boots\./);
  });

  it('says why there is no picture', async () => {
    stubServer({ [ROUTE]: { status: 422, body: { error: 'Add a color to Mystery hat.' } } });
    renderButton();
    await visualize();

    expect((await screen.findByRole('alert')).textContent).toBe('Add a color to Mystery hat.');
  });

  it('is not offered for an outfit with a piece that was deleted', () => {
    stubServer({});
    const outfit = { id: 'a', itemIds: ['1', '9'], itemTitles: ['Silk Blouse', 'Lost Hat'], createdAt: '2026-01-01' };
    const pieces = [
      { title: 'Silk Blouse', item: wardrobeItem('1', 'Silk Blouse', 'Tops'), isDeleted: false },
      { title: 'Lost Hat', isDeleted: true },
    ];
    const Dialog = () => (
      <SavedOutfitDialog
        outfit={outfit}
        pieces={pieces}
        items={[]}
        pictures={useOutfitPictures()}
        onDelete={vi.fn()}
        onChanged={vi.fn()}
        onClose={vi.fn()}
        apiUrl="http://api.test"
      />
    );
    render(<Dialog />, { wrapper: ServerData });

    expect(screen.queryByRole('button', { name: 'Visualize' })).toBeNull();
    screen.getByRole('button', { name: 'Delete' });
  });
});
