import { expect, test } from '@playwright/test';
import { addItem, signIn, uniqueName } from './actions';

test('generates an outfit and saves it', async ({ page }) => {
  await signIn(page, uniqueName('Outfit tester'));
  await addItem(page, 'White Linen Shirt', 'Tops');
  await addItem(page, 'Navy Wool Trousers', 'Bottoms');
  await addItem(page, 'Brown Leather Loafers', 'Shoes');

  await page.getByRole('link', { name: 'Outfits' }).click();
  await page.getByLabel("What's it for?").fill('Lunch in the park');
  await page.getByText('Safe', { exact: true }).click();
  await page.getByLabel('Temperature').selectOption('70');
  await page.getByRole('button', { name: 'Make 5 outfits' }).click();
  await expect(page.getByText('Light on top and darker below.')).toBeVisible();

  await page.getByRole('button', { name: /Save/ }).click();
  await page.getByRole('link', { name: 'Saved (1)' }).click();

  await page.reload();
  const savedOutfit = page.getByRole('article');
  await expect(savedOutfit).toHaveCount(1);
  await expect(savedOutfit).toContainText('Navy Wool Trousers');
  await expect(savedOutfit).toContainText('Lunch in the park. Boldness: safe (easy, familiar combinations). Temperature: 70°F');

  await savedOutfit.getByRole('button', { name: 'Visualize' }).click();
  const picture = page.getByRole('img', { name: 'The outfit on a mannequin' });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBe(1);
});
