import { expect, test } from '@playwright/test';
import { addItem, deleteItems, signIn, uniqueName, waitForWardrobe } from './actions';

test('generates an outfit and saves it', async ({ page }) => {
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
  const newPicture = page.getByRole('img', { name: 'The outfit, drawn by AI' });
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
  const visualize = page.getByRole('dialog', { name: 'Picture of your outfit' });
  const picture = visualize.getByRole('img', { name: 'The outfit, drawn by AI' });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBe(1);

  await visualize.getByRole('button', { name: 'Close' }).click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(savedOutfit.getByRole('img', { name: 'The outfit, drawn by AI' })).toBeVisible();

  page.on('dialog', confirmation => confirmation.accept());
  await page.getByRole('link', { name: 'Wardrobe' }).click();
  await waitForWardrobe(page);
  await deleteItems(page, 'Navy Wool Trousers');
  await page.getByRole('link', { name: 'Outfits' }).click();
  await page.getByRole('link', { name: 'Saved (1)' }).click();
  // The new outfit is an article too, until the page has changed
  await page.getByRole('region', { name: 'Saved outfits' }).getByRole('button').click();
  await expect(dialog).toContainText('Navy Wool Trousers (deleted)');
});

test('changes an outfit before and after it is saved', async ({ page }) => {
  await signIn(page, uniqueName('Outfit changer'));
  await addItem(page, 'White Linen Shirt', 'Tops');
  await addItem(page, 'Navy Wool Trousers', 'Bottoms');
  await addItem(page, 'Brown Leather Loafers', 'Shoes');
  await page.getByRole('link', { name: 'Outfits' }).click();
  await page.getByRole('button', { name: 'Make 5 outfits' }).click();
  await expect(page.getByText('Light on top and darker below.')).toBeVisible();

  // Not before, because the stand-in for the AI picks the first three items
  await page.getByRole('link', { name: 'Wardrobe' }).click();
  await waitForWardrobe(page);
  await addItem(page, 'Black Ankle Boots', 'Shoes');
  await page.getByRole('link', { name: 'Outfits' }).click();

  await page.getByRole('button', { name: 'Change it' }).click();
  const change = page.getByRole('dialog', { name: 'Change this outfit' });
  await change.getByRole('button', { name: 'Swap Brown Leather Loafers' }).click();
  await change.getByRole('button', { name: 'Black Ankle Boots', exact: true }).click();
  await change.getByRole('button', { name: 'Update picture' }).click();
  await expect(change).toContainText('The picture shows your changes.');
  await change.getByRole('button', { name: 'Like and save' }).click();
  await expect(page.getByRole('button', { name: 'Liked and saved' })).toBeVisible();

  await page.getByRole('link', { name: 'Saved (1)' }).click();
  const savedOutfits = page.getByRole('region', { name: 'Saved outfits' }).getByRole('article');
  await savedOutfits.getByRole('button').click();
  const saved = page.getByRole('dialog', { name: 'Saved outfit' });
  await expect(saved).toContainText('Black Ankle Boots');
  await saved.getByRole('button', { name: 'Change it' }).click();
  await change.getByRole('button', { name: 'Take off White Linen Shirt' }).click();
  await change.getByRole('button', { name: 'Save as a new outfit' }).click();

  await expect(saved).not.toContainText('White Linen Shirt');
  await saved.getByRole('button', { name: 'Close' }).click();
  await expect(savedOutfits).toHaveCount(2);
  // The second one was drawn because it was saved without a picture
  await expect(savedOutfits.getByRole('img', { name: 'The outfit, drawn by AI' })).toHaveCount(2);
});
