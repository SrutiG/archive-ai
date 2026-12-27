import { expect, test } from '@playwright/test';
import { addItem, signIn, uniqueName } from './actions';

test('generates an outfit and saves it', async ({ page }) => {
  await signIn(page, uniqueName('Outfit tester'));
  await addItem(page, 'White Linen Shirt', 'Tops');
  await addItem(page, 'Navy Wool Trousers', 'Bottoms');
  await addItem(page, 'Brown Leather Loafers', 'Shoes');

  await page.getByRole('link', { name: 'Outfits' }).click();
  await page.getByRole('button', { name: /^Generate/ }).click();
  await expect(page.getByText('Light on top and darker below.')).toBeVisible();

  await page.getByRole('button', { name: /Save/ }).click();
  await page.getByRole('link', { name: 'Saved (1)' }).click();

  await page.reload();
  const savedOutfit = page.getByRole('article');
  await expect(savedOutfit).toHaveCount(1);
  await expect(savedOutfit).toContainText('Navy Wool Trousers');
});
