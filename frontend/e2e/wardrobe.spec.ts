import { expect, test } from '@playwright/test';
import { addItem, deleteItems, itemCard, renameItem, signIn, uniqueName, waitForWardrobe } from './actions';

const LIVE_CHECK_TITLE = 'Deploy check';

test('adds, edits and deletes an item', { tag: '@live' }, async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await signIn(page, uniqueName('Wardrobe tester'));
  await deleteItems(page, LIVE_CHECK_TITLE); // left behind if an earlier check failed

  const title = uniqueName(LIVE_CHECK_TITLE);
  await addItem(page, title, 'Tops');

  await renameItem(page, title, `${title} edited`);
  await page.reload();
  await expect(itemCard(page, `${title} edited`)).toBeVisible();

  await deleteItems(page, `${title} edited`);
  await page.reload();
  await waitForWardrobe(page);
  await expect(itemCard(page, title)).toHaveCount(0);
});

test('signing out hides the wardrobe from the next person', async ({ page }) => {
  await signIn(page, uniqueName('First person'));
  await addItem(page, 'Red Silk Scarf', 'Accessories');
  await page.getByRole('button', { name: 'Sign out' }).click();

  await signIn(page, uniqueName('Second person'));
  await expect(page.getByText('Start with one photo')).toBeVisible();
});

test('saves an edit made before the category list has loaded', async ({ page }) => {
  await signIn(page, uniqueName('Fast editor'));
  await addItem(page, 'Grey Wool Coat', 'Outerwear');

  await page.route(/\/api\/(sub)?categories$/, async route => {
    await new Promise(resolve => setTimeout(resolve, 2_000));
    await route.continue();
  });
  await renameItem(page, 'Grey Wool Coat', 'Charcoal Wool Coat');
});

test('shows each new piece at the start of its row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1600 });
  await signIn(page, uniqueName('Shoe collector'));
  for (const title of ['Loafers', 'Clogs', 'Sandals', 'Ankle Boots', 'Ballet Flats']) {
    await addItem(page, title, 'Shoes');
    await expect(itemCard(page, title)).toBeInViewport({ ratio: 0.9 });
  }
});
