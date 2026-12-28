import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WardrobeItem } from '../App';
import AddItemModal from '../components/AddItemModal';
import ItemEdit from '../components/ItemEdit';
import ServerData from '../components/ServerData';
import { FakeImage, stubServer, wardrobeItem } from './fakeServer';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn().mockResolvedValue('token-1') }));

const CATEGORIES = {
  'GET /api/categories': { body: ['Tops', 'Bottoms', 'Shoes'] },
  'GET /api/subcategories': { body: { Tops: ['Other', 'Button-Ups', 'Tees'], Bottoms: ['Pants', 'Skirt'] } },
};

beforeEach(() => vi.stubGlobal('Image', FakeImage));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const measurement = (label: string) =>
  screen.getByText(label).parentElement!.querySelector<HTMLInputElement>('input')!;
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const attribute = (label: string) =>
  within(screen.getByText(label, { selector: '.attribute-group-title' }).parentElement!);
const chooseAttribute = async (label: string, option: string) => {
  await userEvent.click(attribute(label).getByRole('combobox'));
  await userEvent.click(attribute(label).getByRole('option', { name: option }));
};
const choosePhoto = (name: string) =>
  userEvent.upload(
    document.querySelector<HTMLInputElement>('input[type="file"]')!,
    new File(['photo'], name, { type: 'image/png' })
  );
const preview = () => screen.queryByAltText<HTMLImageElement>('Preview');

function sentForm(fetchMock: ReturnType<typeof stubServer>) {
  const form = fetchMock.mock.calls.find(([, options]) => options?.body instanceof FormData)?.[1]?.body as FormData;
  return Object.fromEntries(form.entries());
}

describe('adding an item by hand', () => {
  const openForm = async (reply: { status?: number; body: unknown } = { body: wardrobeItem('1', 'Silk Blouse', 'Tops') }) => {
    const fetchMock = stubServer({ ...CATEGORIES, 'POST /api/items': reply });
    const onItemsAdded = vi.fn();
    const onClose = vi.fn();
    render(
      <AddItemModal isOpen onClose={onClose} onItemsAdded={onItemsAdded} onFoundItemsAdded={vi.fn()} onItemUpdated={vi.fn()} apiUrl="http://api.test" ownedTitles={[]} loading={false} setLoading={vi.fn()} />,
      { wrapper: ServerData }
    );
    await userEvent.click(screen.getByText('Fill in a form instead'));
    await screen.findByRole('option', { name: 'Tops' });
    return { fetchMock, onItemsAdded, onClose };
  };

  it('sends only what was filled in', async () => {
    const { fetchMock, onItemsAdded, onClose } = await openForm();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add Item' }).disabled).toBe(true);
    await userEvent.type(field('Item Title *'), 'Silk Blouse');
    await userEvent.selectOptions(field('Category *'), 'Tops');
    expect(field('Sub-category').value).toBe('');
    await click('Add Item');

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onItemsAdded).toHaveBeenCalledTimes(1);
    expect(sentForm(fetchMock)).toEqual({ title: 'Silk Blouse', category: 'Tops' });
  });

  it('sends every detail', async () => {
    const { fetchMock, onClose } = await openForm();
    await userEvent.type(field('Item Title *'), 'Silk Blouse');
    await userEvent.selectOptions(field('Category *'), 'Tops');
    await userEvent.selectOptions(field('Sub-category'), 'Tees');
    await userEvent.type(field('Description'), 'Soft and light');
    await userEvent.type(measurement('Size'), '8');
    await userEvent.type(measurement('Chest (inches)'), '38');
    await choosePhoto('blouse.png');
    await waitFor(() => expect(preview()?.src).toMatch(/^data:/));
    await click(/More details/);
    await chooseAttribute('Colors', 'Black');
    await chooseAttribute('Warmth', 'Lightweight');
    await userEvent.type(screen.getByPlaceholderText(/Dry clean only/), ' Hand wash ');
    await click('Add Item');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const { photo, measurements, ...details } = sentForm(fetchMock);
    expect((photo as File).name).toBe('blouse.png');
    expect(JSON.parse(measurements as string)).toEqual({ size: '8', chest: 38 });
    expect(details).toEqual({
      title: 'Silk Blouse', category: 'Tops', subCategory: 'Tees', description: 'Soft and light',
      colors: '["black"]', warmth: 'lightweight', careNotes: 'Hand wash',
    });
  });

  it('forgets a photo that was removed, and measurements of another category', async () => {
    const { fetchMock, onClose } = await openForm();
    await userEvent.type(field('Item Title *'), 'Trousers');
    await userEvent.selectOptions(field('Category *'), 'Tops');
    await userEvent.type(measurement('Chest (inches)'), '38');
    await userEvent.selectOptions(field('Category *'), 'Bottoms');
    await choosePhoto('wrong.png');
    await waitFor(() => expect(preview()).not.toBeNull());
    await click('Remove');
    expect(preview()).toBeNull();
    await click('Add Item');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sentForm(fetchMock)).toEqual({ title: 'Trousers', category: 'Bottoms' });
  });

  it('says why an item was not added, and keeps what was typed', async () => {
    const { onClose } = await openForm({ status: 400, body: { error: 'That file is not a photo.' } });
    await userEvent.type(field('Item Title *'), 'Silk Blouse');
    await userEvent.selectOptions(field('Category *'), 'Tops');
    await click('Add Item');

    await screen.findByText('That file is not a photo.');
    expect(field('Item Title *').value).toBe('Silk Blouse');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says so when it cannot use the camera', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await openForm();
    await click('Use camera');
    await screen.findByText('Could not access camera. Please check permissions.');
  });
});

it('turns the camera off when the form is left', async () => {
  const stop = vi.fn();
  vi.stubGlobal('navigator', {
    ...navigator,
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) },
  });
  stubServer(CATEGORIES);
  render(
    <AddItemModal isOpen onClose={vi.fn()} onItemsAdded={vi.fn()} onFoundItemsAdded={vi.fn()} onItemUpdated={vi.fn()} apiUrl="http://api.test" ownedTitles={[]} loading={false} setLoading={vi.fn()} />,
    { wrapper: ServerData }
  );
  await userEvent.click(screen.getByText('Fill in a form instead'));
  await click('Use camera');
  await screen.findByRole('button', { name: 'Loading...' });
  expect(stop).not.toHaveBeenCalled();

  cleanup();
  expect(stop).toHaveBeenCalledTimes(1);
});

describe('editing an item', () => {
  const blouse = wardrobeItem('1', 'Silk Blouse', 'Tops', {
    subCategory: 'Button-Ups', description: 'Soft', colors: ['ivory'], silhouettes: ['v-neck'], fit: 'slim',
    brand: 'Equipment', careNotes: 'Hand wash', measurements: { size: 'S', chest: 36 }, imageUrl: '/uploads/blouse.jpg',
  }) as WardrobeItem;

  type Reply = { status?: number; body: unknown };
  const openForm = async (item = blouse, reply: Reply = { body: item }, shopPage: Reply = { body: { items: [] } }) => {
    const fetchMock = stubServer({ ...CATEGORIES, 'POST /api/found-items/from-link': shopPage, [`PUT /api/items/${item.id}`]: reply });
    const onItemUpdated = vi.fn();
    const onUnsavedChange = vi.fn();
    render(
      <ItemEdit item={item} onItemUpdated={onItemUpdated} onCancel={vi.fn()} onUnsavedChange={onUnsavedChange} apiUrl="http://api.test" />,
      { wrapper: ServerData }
    );
    await screen.findByRole('option', { name: 'Bottoms' });
    const save = async () => {
      await click('Update Item');
      await waitFor(() => expect(onItemUpdated).toHaveBeenCalled());
      const { measurements, ...details } = sentForm(fetchMock);
      return { ...details, measurements: measurements && JSON.parse(measurements as string) };
    };
    return { save, onItemUpdated, onUnsavedChange };
  };

  it('starts from what is saved, and sends it all', async () => {
    const { save, onUnsavedChange } = await openForm();
    await waitFor(() => expect(preview()?.src).toBe('http://api.test/uploads/blouse.jpg'));
    expect(measurement('Chest (inches)').value).toBe('36');
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);

    expect(await save()).toMatchObject({
      title: 'Silk Blouse', category: 'Tops', subCategory: 'Button-Ups', description: 'Soft', colors: '["ivory"]',
      fabrics: '[]', silhouettes: '["v-neck"]', formalities: '[]', styleTags: '[]', seasons: '[]', occasions: '[]',
      pattern: '', fit: 'slim', warmth: '', sheerness: '', brand: 'Equipment', careNotes: 'Hand wash',
      measurements: { size: 'S', chest: 36 },
    });
  });

  describe('shows only the details that fit the piece', () => {
    const openDetails = async (title: string, category: string, subCategory: string) => {
      await openForm(wardrobeItem('1', title, category, { subCategory }) as WardrobeItem);
      await click(/More details/);
    };
    const shown = (label: string) => screen.queryByText(label, { selector: '.attribute-group-title' }) !== null;

    it('asks nothing about the size, warmth or sheerness of sunglasses', async () => {
      await openDetails('Cat Eye Sunglasses', 'Accessories', 'Sunglasses');
      expect(screen.queryByText('Size')).toBeNull();
      expect([shown('Warmth'), shown('Sheerness'), shown('Formalities')]).toEqual([false, false, true]);
    });

    it('asks how warm a scarf is', async () => {
      await openDetails('Wool Scarf', 'Accessories', 'Scarf');
      expect([shown('Warmth'), shown('Sheerness')]).toEqual([true, true]);
    });

    it('asks for a shoe size, and not for a clothing size', async () => {
      await openDetails('Chelsea Boots', 'Shoes', 'Boots');
      screen.getByText(/^Shoe Size/);
      expect(screen.queryByText('Size')).toBeNull();
    });

    it('offers the heel and height of boots', async () => {
      await openDetails('Chelsea Boots', 'Shoes', 'Boots');
      await chooseAttribute('Heel and height', 'Flat Heel');
      await chooseAttribute('Heel and height', 'Knee High');
    });

    it('does not ask for the inseam of a skirt', async () => {
      await openDetails('Pleated Skirt', 'Bottoms', 'Skirt');
      screen.getByText('Waist (inches)');
      expect(screen.queryByText('Inseam (inches)')).toBeNull();
    });

    it.each([
      { category: 'Bottoms', subCategory: 'Pants', choices: ['High Rise', 'Full Length'] },
      { category: 'Bottoms', subCategory: 'Skirt', choices: ['Mid Rise', 'Midi'] },
      { category: 'Outerwear', subCategory: 'Coat', choices: ['Hooded', 'Knee Length'] },
    ])('offers $choices for $subCategory', async ({ category, subCategory, choices }) => {
      await openDetails('Black Piece', category, subCategory);
      for (const choice of choices) {
        await chooseAttribute('Silhouettes', choice);
      }
    });
  });

  describe('comfort', () => {
    const bothers = () => screen.queryByRole('group', { name: 'What bothers you?' });

    it('asks what bothers you only about a piece that is not comfortable', async () => {
      const { save } = await openForm();
      await userEvent.click(field('A few hours'));
      expect(bothers()).toBeNull();

      await userEvent.click(field('A few minutes'));
      await userEvent.click(field('Digs in'));
      await userEvent.click(field('Other'));
      await userEvent.type(field('What bothers you? Other'), 'cold zipper');
      await userEvent.click(field('For something special'));
      expect(await save()).toMatchObject({
        comfort: 'few-minutes', discomforts: '["Digs in","cold zipper"]', wearableWhen: 'special-occasion',
      });
    });

    const uncomfortable = { ...blouse, comfort: 'few-minutes', discomforts: ['Digs in', 'Heavy'], wearableWhen: 'asked-for' } as WardrobeItem;

    it('shows saved reasons as one line until the user changes them', async () => {
      await openForm(uncomfortable);
      screen.getByText('Digs in, heavy. Only if I ask.');
      expect(bothers()).toBeNull();
      await click('Change what bothers you');
      expect(field('Heavy').checked).toBe(true);
    });

    const choicesFor = async (category: string, subCategory: string, reasons: Partial<WardrobeItem> = {}) => {
      await openForm(wardrobeItem('1', subCategory, category, { subCategory, comfort: 'few-minutes', ...reasons }) as WardrobeItem);
      await click('Change what bothers you');
      return (question: string) =>
        [...screen.getByRole('group', { name: question }).querySelectorAll('label')].map(label => label.textContent);
    };

    it.each([
      { category: 'Shoes', subCategory: 'Heels', reason: 'Pinches my toes', whens: ['With socks or tights', "When I won't walk much", 'For something special', 'Only if I ask'] },
      { category: 'Shoes', subCategory: 'Sandals', reason: 'Straps dig in', whens: ["When I won't walk much", 'For something special', 'Only if I ask'] },
      { category: 'Bottoms', subCategory: 'Jeans', reason: 'Hard to sit in', whens: ['With a layer under it', 'For something special', 'Only if I ask'] },
      { category: 'Activewear', subCategory: 'Leggings', reason: 'Slides down', whens: ['For something special', 'Only if I ask'] },
      { category: 'Jewelry', subCategory: 'Earrings', reason: 'Irritates my ears', whens: ['For something special', 'Only if I ask'] },
      { category: 'Accessories', subCategory: 'Beanie', reason: 'Squeezes my head', whens: ['For something special', 'Only if I ask'] },
    ])('fits the reasons to $category: $subCategory', async ({ category, subCategory, reason, whens }) => {
      const choices = await choicesFor(category, subCategory);
      expect(choices('What bothers you?')).toContain(reason);
      expect(choices('What bothers you?')).not.toContain('Tight at the neck');
      expect(choices('When is it OK?')).toEqual(whens);
    });

    it('keeps reasons in view that were saved before they were fitted to the item', async () => {
      const choices = await choicesFor('Shoes', 'Sandals', { discomforts: ['Digs in', 'Clingy'], wearableWhen: 'layer-under' });
      expect(choices('What bothers you?')).toEqual(expect.arrayContaining(['Digs in', 'Clingy', 'Gives blisters']));
      expect(field('With socks or tights').checked).toBe(true);
      await userEvent.click(field('Digs in'));
      expect(field('Digs in').checked).toBe(false);
      expect(field('Clingy').checked).toBe(true);
    });

    it('forgets the reasons once a piece is comfortable', async () => {
      const { save } = await openForm(uncomfortable);
      await userEvent.click(field('All day'));
      expect(await save()).toMatchObject({ comfort: 'all-day', discomforts: '[]', wearableWhen: '' });
    });

    it('is not asked about a bag', async () => {
      await openForm(wardrobeItem('1', 'Leather Tote', 'Bags') as WardrobeItem);
      expect(screen.queryByLabelText('All day')).toBeNull();
    });
  });

  it('reads the older single silhouette', async () => {
    const { save } = await openForm({ ...blouse, silhouettes: undefined, silhouette: 'cropped' });
    expect(await save()).toMatchObject({ silhouettes: '["cropped"]' });
  });

  it('replaces the photo', async () => {
    const { save, onUnsavedChange } = await openForm();
    await choosePhoto('new.png');
    await waitFor(() => expect(preview()?.src).toMatch(/^data:/));
    screen.getByRole('button', { name: 'Undo' });
    expect(onUnsavedChange).toHaveBeenLastCalledWith(true);
    expect(((await save()) as { photo?: File }).photo?.name).toBe('new.png');
  });

  it('goes back to the saved photo', async () => {
    const { onUnsavedChange } = await openForm();
    const saved = (await screen.findByAltText<HTMLImageElement>('Preview')).src;
    await choosePhoto('new.png');
    await waitFor(() => expect(preview()?.src).toMatch(/^data:/));
    await click('Undo');
    expect(preview()?.src).toBe(saved);
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);
  });

  it('says why a change was not saved', async () => {
    const { onItemUpdated } = await openForm(blouse, { status: 400, body: { error: 'Please shorten the "title" field.' } });
    await click('Update Item');
    await screen.findByText('Please shorten the "title" field.');
    expect(onItemUpdated).not.toHaveBeenCalled();
  });

  it('clears what the user empties', async () => {
    const { save } = await openForm();
    await userEvent.clear(field('Description'));
    await userEvent.clear(measurement('Size'));
    await userEvent.clear(measurement('Chest (inches)'));
    await click(/More details/);
    await click('Clear Brand');
    await userEvent.clear(screen.getByPlaceholderText(/Dry clean only/));
    await click(/Hide details/);

    expect(await save()).toMatchObject({ description: '', brand: '', careNotes: '', measurements: {} });
  });

  describe('with a link to the shop', () => {
    const LINK = 'https://shop.test/blouse';
    const SHOP_PHOTO = 'https://shop.test/blouse.jpg';
    const listed = { title: 'The Blouse', category: 'Tops', colors: ['white'], pattern: 'solid', likelyFabrics: ['silk'], imageUrl: SHOP_PHOTO };
    const page = { body: { items: [listed] } };
    const pasteLink = async () => {
      await userEvent.click(field('Link to the shop'));
      await userEvent.paste(LINK);
    };

    it('takes the photo and what is missing', async () => {
      const { save } = await openForm({ ...blouse, imageUrl: '' }, undefined, page);
      await pasteLink();
      await screen.findByText("We used the shop's photo, and filled in details that were missing.");
      expect(preview()?.src).toBe(SHOP_PHOTO);
      expect(await save()).toMatchObject({
        productUrl: LINK, imageUrl: SHOP_PHOTO, pattern: 'solid', title: 'Silk Blouse', colors: '["ivory"]', fabrics: '[]',
      });
    });

    it('takes the photo when the saved one no longer opens', async () => {
      await openForm({ ...blouse, imageUrl: 'https://shop.test/gone.jpg' }, undefined, page);
      await pasteLink();
      await waitFor(() => expect(preview()?.src).toBe(SHOP_PHOTO));
    });

    it('keeps a photo that works, until the user asks for the one from the shop', async () => {
      const { save } = await openForm(blouse, undefined, page);
      await screen.findByAltText('Preview');
      await pasteLink();
      await screen.findByText('We filled in details that were missing, and kept your photo.');
      expect(preview()?.src).toBe('http://api.test/uploads/blouse.jpg');
      await click("Use this page's photo and details");
      await waitFor(() => expect(preview()?.src).toBe(SHOP_PHOTO));
      expect(await save()).toMatchObject({ imageUrl: SHOP_PHOTO });
    });

    it('does not use a photo that does not open', async () => {
      const gone = { body: { items: [{ ...listed, imageUrl: 'https://shop.test/gone.jpg' }] } };
      const { save } = await openForm({ ...blouse, imageUrl: '' }, undefined, gone);
      await pasteLink();
      await screen.findByText('We filled in details that were missing, but found no photo on this page that opens.');
      expect(preview()).toBeNull();
      expect(await save()).not.toHaveProperty('imageUrl');
    });

    it('still saves the link when the page cannot be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { save } = await openForm(blouse, undefined, { status: 422, body: { error: "We couldn't read that page." } });
      await pasteLink();
      await screen.findByText("We couldn't read this page. You can still save the link.");
      expect(await save()).toMatchObject({ productUrl: LINK });
    });

    it('does not read a saved link again by itself', async () => {
      const { save } = await openForm({ ...blouse, productUrl: LINK }, undefined, page);
      await userEvent.click(field('Link to the shop'));
      await userEvent.tab();
      expect(await save()).toMatchObject({ pattern: '' });
    });
  });

  it('removes the photo', async () => {
    const { save, onUnsavedChange } = await openForm();
    await screen.findByAltText('Preview');
    await click('Remove');
    expect(preview()).toBeNull();
    expect(onUnsavedChange).toHaveBeenLastCalledWith(true);
    expect(await save()).toMatchObject({ removePhoto: 'true' });
  });
});
