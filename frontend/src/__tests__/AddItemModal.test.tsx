import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AddItemModal from '../components/AddItemModal';
import ServerData from '../components/ServerData';
import { stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const openModal = (answerToConfirm = false) => {
  const confirm = vi.fn(() => answerToConfirm);
  vi.stubGlobal('confirm', confirm);
  const onClose = vi.fn();
  const onItemAdded = vi.fn();
  const { container } = render(
    <AddItemModal isOpen onClose={onClose} onItemAdded={onItemAdded} apiUrl="" loading={false} setLoading={vi.fn()} />,
    { wrapper: ServerData }
  );
  const clickOutside = () => userEvent.click(container.querySelector('.add-item-modal-overlay')!);
  return { confirm, onClose, onItemAdded, clickOutside };
};

describe('AddItemModal', () => {
  it('keeps a started item when the user decides not to discard it', async () => {
    stubServer({ 'GET /api/categories': { body: ['Tops'] }, 'GET /api/subcategories': { body: {} } });
    const { confirm, onClose, clickOutside } = openModal();
    await userEvent.click(screen.getByText('Add Manually'));
    await userEvent.type(screen.getByLabelText('Item Title *'), 'Silk Blouse');

    await clickOutside();
    await userEvent.click(screen.getByRole('button', { name: /Back/ }));

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>('Item Title *').value).toBe('Silk Blouse');
  });

  it('closes when the user agrees to discard', async () => {
    const { onClose, clickOutside } = openModal(true);
    await userEvent.click(screen.getByText('Batch Text Input'));
    await userEvent.type(screen.getByRole('textbox'), 'gray sweater');

    await clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without asking when nothing was entered', async () => {
    const { confirm, onClose, clickOutside } = openModal();
    await userEvent.click(screen.getByText('Batch Text Input'));

    await clickOutside();

    expect(confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows what a batch added and skipped until the user is done', async () => {
    stubServer({
      'POST /api/items/batch': {
        body: { createdItems: [wardrobeItem('1', 'Gray Sweater', 'Tops')], skippedTitles: ['White Sneakers'] },
      },
    });
    const { confirm, onClose, onItemAdded } = openModal();
    await userEvent.click(screen.getByText('Batch Text Input'));
    await userEvent.type(screen.getByRole('textbox'), 'gray sweater, white sneakers');
    await userEvent.click(screen.getByRole('button', { name: 'Add items' }));

    await screen.findByText('Gray Sweater');
    screen.getByText(/White Sneakers/);
    expect(onItemAdded).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
