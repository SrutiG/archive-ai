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
  const onItemsAdded = vi.fn();
  const { container } = render(
    <AddItemModal isOpen onClose={onClose} onItemsAdded={onItemsAdded} loading={false} setLoading={vi.fn()} />,
    { wrapper: ServerData }
  );
  const clickOutside = () => userEvent.click(container.querySelector('.add-item-modal-overlay')!);
  return { confirm, onClose, onItemsAdded, clickOutside };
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
    const { confirm, onClose, onItemsAdded } = openModal();
    await userEvent.click(screen.getByText('Batch Text Input'));
    await userEvent.type(screen.getByRole('textbox'), 'gray sweater, white sneakers');
    await userEvent.click(screen.getByRole('button', { name: 'Add items' }));

    await screen.findByText('Gray Sweater');
    screen.getByText(/White Sneakers/);
    expect(onItemsAdded).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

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
    await userEvent.click(screen.getByText('Search Products'));
    await userEvent.type(screen.getByRole('textbox'), 'turtleneck{Enter}');
    await userEvent.click(await screen.findByText('Ribbed Turtleneck'));

    expect((await screen.findByRole('alert')).textContent).toBe('Not added');
    screen.getByText('Ribbed Turtleneck');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says so when a product from a link cannot be added', async () => {
    stubServer({
      'POST /api/products/ingest-url': { body: { product: { title: 'Ribbed Turtleneck' } } },
      'POST /api/items/from-product': { status: 500, body: { error: 'Not added' } },
    });
    openModal();
    await userEvent.click(screen.getByText('Add from Link'));
    await userEvent.type(screen.getByRole('textbox'), 'https://shop.test/a');
    await userEvent.click(screen.getByRole('button', { name: 'Fetch' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm & Add' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Not added');
    screen.getByText('Ribbed Turtleneck');
  });
});
