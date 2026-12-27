import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import MissingFieldsButton from '../components/MissingFieldsButton';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const Wardrobe = () => {
  const [items, setItems] = useState<WardrobeItem[]>([
    wardrobeItem('1', 'Wool Coat', 'Outerwear', { fabrics: ['wool'] }),
    wardrobeItem('2', 'Silver Ring', 'Jewelry'),
  ]);
  const replaceItem = (updated: WardrobeItem) =>
    setItems(current => current.map(item => (item.id === updated.id ? updated : item)));
  return <MissingFieldsButton items={items} onItemUpdated={replaceItem} apiUrl="http://api.test" />;
};

const openQuiz = async () => {
  render(<Wardrobe />);
  await userEvent.click(screen.getByRole('button', { name: /Fill in missing details/ }));
};
const choose = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('Missing details quiz', () => {
  it('asks every question in order, saves each answer, and closes at the end', async () => {
    const fetchMock = stubServer({ 'PUT /api/items/1': { body: {} }, 'PUT /api/items/2': { body: {} } });
    await openQuiz();

    screen.getByText("What's the color of Wool Coat?");
    screen.getByText('1 of 4');
    await choose('Black');
    await screen.findByText("What's the neckline of Wool Coat?");
    screen.getByText('2 of 4');
    await choose('Lapel');
    await screen.findByText("What's the length of Wool Coat?");
    await choose('Long');
    await screen.findByText("What's the color of Silver Ring?");
    await choose('Silver');

    expect(screen.queryByText(/What's the/)).toBeNull();
    const saved = fetchMock.mock.calls
      .filter(([, options]) => options?.method === 'PUT')
      .map(([, options]) => JSON.parse(String(options?.body)));
    expect(saved).toEqual([
      { colors: ['black'] },
      { silhouettes: ['lapel'] },
      { silhouettes: ['lapel', 'long'] },
      { colors: ['silver'] },
    ]);
  });

  it('stays on the question when the answer could not be saved', async () => {
    stubServer({ 'PUT /api/items/1': { status: 500, body: {} } });
    await openQuiz();

    await choose('Black');

    await screen.findByText(/That answer wasn't saved/);
    screen.getByText("What's the color of Wool Coat?");
  });
});
