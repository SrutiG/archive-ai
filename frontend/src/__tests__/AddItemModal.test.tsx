import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AddItemModal from '../components/AddItemModal';
import ServerData from '../components/ServerData';
import { stubServer } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

afterEach(cleanup);

const openModal = (answerToConfirm = false) => {
  const confirm = vi.fn(() => answerToConfirm);
  vi.stubGlobal('confirm', confirm);
  const onClose = vi.fn();
  const onItemsAdded = vi.fn();
  const { container } = render(
    <AddItemModal isOpen onClose={onClose} onItemsAdded={onItemsAdded} onFoundItemsAdded={vi.fn()} onItemUpdated={vi.fn()} apiUrl="http://api.test" ownedTitles={['White Sneakers']} loading={false} setLoading={vi.fn()} />,
    { wrapper: ServerData }
  );
  const clickOutside = () => userEvent.click(container.querySelector('.add-item-modal-overlay')!);
  return { confirm, onClose, onItemsAdded, clickOutside };
};

describe('AddItemModal', () => {
  it('keeps a started item when the user decides not to discard it', async () => {
    stubServer({ 'GET /api/categories': { body: ['Tops'] }, 'GET /api/subcategories': { body: {} } });
    const { confirm, onClose, clickOutside } = openModal();
    await userEvent.click(screen.getByText('Fill in a form instead'));
    await userEvent.type(screen.getByLabelText('Item Title *'), 'Silk Blouse');

    await clickOutside();
    await userEvent.click(screen.getByRole('button', { name: /Back/ }));

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>('Item Title *').value).toBe('Silk Blouse');
  });

  it('closes when the user agrees to discard', async () => {
    const { onClose, clickOutside } = openModal(true);
    await userEvent.click(screen.getByRole('button', { name: 'Type a list' }));
    await userEvent.type(screen.getByRole('textbox'), 'gray sweater');

    await clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without asking when nothing was entered', async () => {
    const { confirm, onClose, clickOutside } = openModal();

    await clickOutside();

    expect(confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the search results and says so when a product cannot be added', async () => {
    // jsdom has no scrollIntoView
    Element.prototype.scrollIntoView = vi.fn();
    stubServer({
      'GET /api/products/search': { body: { results: [{ title: 'Ribbed Turtleneck' }] } },
      'POST /api/items/from-product': { status: 500, body: { error: 'Not added' } },
    });
    const { onClose } = openModal();
    await userEvent.click(screen.getByRole('button', { name: 'Shop links' }));
    await userEvent.click(screen.getByText('No link? Search shops'));
    await userEvent.type(screen.getByRole('textbox'), 'turtleneck{Enter}');
    await userEvent.click(await screen.findByText('Ribbed Turtleneck'));

    expect((await screen.findByRole('alert')).textContent).toBe('Not added');
    screen.getByText('Ribbed Turtleneck');
    expect(onClose).not.toHaveBeenCalled();
  });
});
