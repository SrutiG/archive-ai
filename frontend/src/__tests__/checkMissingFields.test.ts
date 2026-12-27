import { describe, expect, it } from 'vitest';
import type { WardrobeItem } from '../App';
import { checkMissingFields, getMissingFieldsSummary } from '../utils/checkMissingFields';

const item = (overrides: Partial<WardrobeItem>): WardrobeItem => ({
  id: 'item-1',
  title: 'Item',
  imageUrl: '',
  category: 'Accessories',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const missingFor = (overrides: Partial<WardrobeItem>) =>
  checkMissingFields([item(overrides)])[0]?.missingFields ?? [];

describe('checkMissingFields', () => {
  it('asks for the fields that apply to each category', () => {
    expect(missingFor({ category: 'Tops' })).toEqual(['color', 'neckline', 'length']);
    expect(missingFor({ category: 'Bottoms' })).toEqual(['color', 'length', 'rise']);
    expect(missingFor({ category: 'Shoes' })).toEqual(['color']);
  });

  it('leaves out items that are complete', () => {
    expect(
      missingFor({ category: 'Tops', colors: ['black'], silhouettes: ['v-neck', 'cropped'] })
    ).toEqual([]);
  });

  it('does not ask for the length of a bodysuit', () => {
    expect(
      missingFor({ title: 'Lace Bodysuit', category: 'Tops', colors: ['black'] })
    ).toEqual(['neckline']);
  });
});

describe('getMissingFieldsSummary', () => {
  it('counts each missing field across items', () => {
    const missing = checkMissingFields([
      item({ category: 'Shoes' }),
      item({ category: 'Bottoms', silhouettes: ['high-rise'] }),
    ]);

    expect(getMissingFieldsSummary(missing)).toBe('2 missing colors, 1 missing length');
  });

  it('is empty when nothing is missing', () => {
    expect(getMissingFieldsSummary([])).toBe('');
  });
});
