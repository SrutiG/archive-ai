import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WardrobePage from '../pages/WardrobePage';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('../contexts/UserContext', () => ({ useUser: () => ({ currentUser: { id: 'user-1' } }) }));

afterEach(cleanup);

const renderPage = () => render(<WardrobePage apiUrl="http://api.test" />);

describe('WardrobePage', () => {
  it('says the items are safe when they fail to load, and can try again', async () => {
    const replies: Parameters<typeof stubServer>[0] = { 'GET /api/items': { status: 500, body: {} } };
    stubServer(replies);
    renderPage();

    await screen.findByText(/Your items are safe/);
    expect(screen.queryByText(/No items yet/)).toBeNull();

    replies['GET /api/items'] = { body: [wardrobeItem('1', 'Silk Blouse', 'Tops')] };
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await screen.findByText('Silk Blouse');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('still invites a new user to add a first item', async () => {
    stubServer({ 'GET /api/items': { body: [] } });
    renderPage();

    await screen.findByText(/No items yet/);
  });

  it('labels only the pictures that are not of the item itself', async () => {
    stubServer({
      'GET /api/items': {
        body: [
          wardrobeItem('1', 'Silk Blouse', 'Tops', { imageUrl: 'https://shop.example/blouse.jpg' }),
          wardrobeItem('2', 'Brown Sandals', 'Shoes'),
        ],
      },
    });
    renderPage();

    const label = await screen.findByText('Example photo');
    expect(label.closest('[data-item-id]')?.getAttribute('data-item-id')).toBe('2');
  });
});
