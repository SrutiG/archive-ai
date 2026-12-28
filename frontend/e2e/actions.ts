import { expect, type Page } from '@playwright/test';

export const uniqueName = (label: string) => `${label} ${Date.now()}`;

/** Signs in to a new local account, or to the live app's test account when one is configured. */
export async function signIn(page: Page, localName: string) {
  await page.goto('/');
  if (process.env.LIVE_SITE_URL) {
    await page.getByLabel('Email').fill(requiredSetting('LIVE_CHECK_EMAIL'));
    await page.getByLabel('Password').fill(requiredSetting('LIVE_CHECK_PASSWORD'));
    await page.getByRole('button', { name: 'Sign in' }).click();
  } else {
    await page.getByLabel('Name').fill(localName);
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByRole('button', { name: '+ Add Item' })).toBeVisible();
  await waitForWardrobe(page);
}

function requiredSetting(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

export async function waitForWardrobe(page: Page) {
  await expect(page.getByRole('heading', { name: /^Your Wardrobe/, level: 2 })).toBeVisible();
}

export const itemCard = (page: Page, title: string) => page.locator('.item-card').filter({ hasText: title });

/** Adds an item, and closes the questions about details that the app could not tell. */
export async function addItem(page: Page, title: string, category: string) {
  await page.getByRole('button', { name: '+ Add Item' }).click();
  await page.getByRole('button', { name: 'Fill in a form' }).click();
  await page.getByLabel('Item Title *').fill(title);
  await page.getByLabel('Category *', { exact: true }).selectOption(category);
  await page.locator('.ItemInput button[type="submit"]').click();
  await expect(itemCard(page, title)).toBeVisible();
  const questions = page.getByRole('dialog', { name: 'Missing details' });
  if (await questions.isVisible()) {
    await questions.getByRole('button', { name: 'Close' }).click();
  }
}

export async function renameItem(page: Page, title: string, newTitle: string) {
  await itemCard(page, title).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Item Title *').fill(newTitle);
  await dialog.getByRole('button', { name: 'Update Item' }).click();
  await expect(itemCard(page, newTitle)).toBeVisible();
}

/** Deletes every item whose title contains this text. */
export async function deleteItems(page: Page, title: string) {
  const cards = itemCard(page, title);
  for (let left = await cards.count(); left > 0; left--) {
    await cards.first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete item' }).click();
    await expect(cards).toHaveCount(left - 1);
  }
}
