import { expect, test, type Page } from '@playwright/test';
import { addItem, itemCard, signIn, uniqueName, waitForWardrobe } from './actions';

const LIVE_CHECK_TITLE = 'Deploy check';

async function deleteItems(page: Page, title: string | RegExp) {
  const cards = itemCard(page, title);
  for (let left = await cards.count(); left > 0; left--) {
    await cards.first().getByRole('button', { name: /Delete/ }).click();
    await expect(cards).toHaveCount(left - 1);
  }
}

test('adds, edits and deletes an item', { tag: '@live' }, async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await signIn(page, uniqueName('Wardrobe tester'));
  await deleteItems(page, new RegExp(`^${LIVE_CHECK_TITLE}`)); // left behind if an earlier check failed

  const title = uniqueName(LIVE_CHECK_TITLE);
  await addItem(page, title, 'Tops');

  await itemCard(page, title).getByRole('button', { name: /Edit/ }).click();
  await page.getByLabel('Item Title *').fill(`${title} edited`);
  await page.locator('button[type="submit"]').click();
  await expect(itemCard(page, `${title} edited`)).toBeVisible();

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
  await expect(page.getByText('No items yet')).toBeVisible();
});
