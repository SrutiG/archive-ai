import { expect, test } from '@playwright/test';
import { addItem, signIn, uniqueName } from './actions';

test('generates an outfit, saves it and grades it', async ({ page }) => {
  await signIn(page, uniqueName('Outfit tester'));
  await addItem(page, 'White Linen Shirt', 'Tops');
  await addItem(page, 'Navy Wool Trousers', 'Bottoms');
  await addItem(page, 'Brown Leather Loafers', 'Shoes');

  await page.getByRole('link', { name: 'Outfits' }).click();
  await page.getByLabel("What's it for?").fill('Lunch in the park');
  await page.getByRole('button', { name: /How bold/ }).click();
  await page.getByText('Safe', { exact: true }).click();
  await page.getByRole('button', { name: /the weather/ }).click();
  await page.getByLabel('Temperature').selectOption('70');
  await page.getByRole('button', { name: 'Make 5 outfits' }).click();
  await expect(page.getByText('Light on top and darker below.')).toBeVisible();

  await page.getByRole('button', { name: 'See it on a mannequin' }).click();
  const newPicture = page.getByRole('img', { name: 'The outfit on a mannequin' });
  await expect(newPicture).toBeVisible();
  await page.reload();
  await expect(newPicture).toBeVisible();

  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(newPicture).toBeHidden();
  await page.getByRole('button', { name: 'Undo clearing' }).click();
  await expect(newPicture).toBeVisible();

  await page.getByRole('button', { name: 'Like and save' }).click();
  await page.getByRole('link', { name: 'Saved (1)' }).click();

  await page.reload();
  const savedOutfit = page.getByRole('article');
  await expect(savedOutfit).toHaveCount(1);
  await savedOutfit.getByRole('button').click();
  const dialog = page.getByRole('dialog', { name: 'Saved outfit' });
  await expect(dialog).toContainText('Navy Wool Trousers');
  await expect(dialog).toContainText('Lunch in the park. Easy, familiar combinations. 70°F');

  await dialog.getByRole('button', { name: 'Open picture' }).click();
  const visualize = page.getByRole('dialog', { name: 'Your outfit on a mannequin' });
  const picture = visualize.getByRole('img', { name: 'The outfit on a mannequin' });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBe(1);

  await visualize.getByRole('button', { name: 'Close' }).click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(savedOutfit.getByRole('img', { name: 'The outfit on a mannequin' })).toBeVisible();

  await page.getByRole('link', { name: 'Grade' }).click();
  await expect(page.getByText('1 of 1.')).toBeVisible();
  await page.getByRole('radio', { name: 'No, not my style' }).check();
  await page.getByRole('group', { name: 'Does the picture show the outfit right?' }).getByRole('radio', { name: 'Yes' }).check();
  await page.getByRole('button', { name: 'Save and next' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Look at your grades again' }).click();
  await expect(page.getByRole('radio', { name: 'No, not my style' })).toBeChecked();
});
