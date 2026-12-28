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

it.each([
  ['Black Workout Leggings', 'Activewear', 'Leggings'],
  ['Gray Gym Shorts', 'Activewear', 'Shorts'],
  ['Short Sleeve Running Top', 'Activewear', 'Other'],
  ['Gray Wool Waistcoat', 'Outerwear', 'Vest'],
  ['Camel Overcoat', 'Outerwear', 'Coat'],
  ['Charcoal Suit Jacket', 'Outerwear', 'Blazer'],
  ['Navy Silk Tie', 'Accessories', 'Tie'],
  ['Tie-Dye Bucket Hat', 'Accessories', 'Hat'],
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
  const tee = own('Gray Workout Tee', 'Activewear');
  const trainers = own('Black Trainers', 'Shoes');
  expect(isWearable([tee, own('Black Workout Leggings', 'Activewear'), trainers])).toBe(true);
  expect(isWearable([tee, own('Black Gym Shorts', 'Activewear'), trainers])).toBe(true);
  expect(isWearable([tee, trainers])).toBe(false);
});

it('puts on one tie at a time', () => {
  expect(canBeWornTogether([own('Navy Tie', 'Accessories'), own('Red Tie', 'Accessories')])).toBe(false);
});
