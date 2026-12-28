import { findCategoryInTitle } from '../domain/categoryKeywords';
import { canBeWornTogether, isWearable } from '../domain/outfitChecks';
import type { WardrobeItem } from '../domain';
import { listSubCategoriesForCategory, resolveSubCategory } from '../wardrobeSubcategories';

const own = (title: string, category: string): WardrobeItem => ({
  id: title,
  title,
  category,
  subCategory: resolveSubCategory(category, undefined, title),
  createdAt: '2026-01-01T00:00:00Z',
});

/** Filed by its name alone, as a product from a shop is. */
const ownAsNamed = (title: string): WardrobeItem => own(title, findCategoryInTitle(title) ?? 'unknown');

it.each([
  ['Black Running Tights', 'Bottoms', 'Leggings'],
  ['White Tennis Skort', 'Bottoms', 'Skirt'],
  ['Gray Wool Waistcoat', 'Outerwear', 'Vest'],
  ['Camel Overcoat', 'Outerwear', 'Coat'],
  ['Charcoal Suit Jacket', 'Outerwear', 'Blazer'],
  ['Navy Silk Tie', 'Accessories', 'Tie'],
  ['Tie-Dye Bucket Hat', 'Accessories', 'Bucket Hat'],
  ['Black Hair Tie', 'Accessories', 'Hair Accessory'],
  ['Steel Watch', 'Jewelry', 'Watch'],
  ['Silver Cufflinks', 'Jewelry', 'Cufflinks'],
  ['Gold Cuff', 'Jewelry', 'Bracelet'],
])('files "%s" in %s under %s, which the forms offer', (title, category, type) => {
  expect(resolveSubCategory(category, undefined, title)).toBe(type);
  expect(listSubCategoriesForCategory(category)).toContain(type);
});

it('knows that a waistcoat goes over a shirt', () => {
  expect(findCategoryInTitle('Gray Waistcoat')).toBe('Outerwear');
});

it('counts gym leggings and shorts as bottoms', () => {
  const tee = ownAsNamed('Gray Workout Tee');
  const trainers = ownAsNamed('Black Trainers');
  expect(isWearable([tee, ownAsNamed('Black Workout Leggings'), trainers])).toBe(true);
  expect(isWearable([tee, ownAsNamed('Black Gym Shorts'), trainers])).toBe(true);
  expect(isWearable([tee, trainers])).toBe(false);
});

it('files a baseball cap by its name alone, and wears one thing on the head', () => {
  const cap = ownAsNamed('Black Baseball Cap');
  expect(cap).toMatchObject({ category: 'Accessories', subCategory: 'Baseball Cap' });
  expect(canBeWornTogether([cap, own('Gray Beanie', 'Accessories')])).toBe(false);
  expect(canBeWornTogether([cap, own('Black Bucket Hat', 'Accessories')])).toBe(false);
});

it('puts on one tie at a time', () => {
  expect(canBeWornTogether([own('Navy Tie', 'Accessories'), own('Red Tie', 'Accessories')])).toBe(false);
});
