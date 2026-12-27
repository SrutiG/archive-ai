import { describe, expect, it } from 'vitest';
import type { WardrobeItem } from '../App';
import { checkMissingFields } from '../utils/checkMissingFields';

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
    expect(missingFor({ category: 'Tops' })).toEqual(['color', 'material', 'neckline', 'length']);
    expect(missingFor({ category: 'Bottoms' })).toEqual(['color', 'material', 'length', 'rise']);
    expect(missingFor({ category: 'Shoes' })).toEqual(['color', 'material']);
    expect(missingFor({ category: 'Bags' })).toEqual(['color', 'material', 'size']);
    expect(missingFor({ category: 'Jewelry' })).toEqual(['color']);
  });

  it('leaves out items that are complete', () => {
    expect(
      missingFor({ category: 'Tops', colors: ['black'], fabrics: ['silk'], silhouettes: ['v-neck', 'cropped'] })
    ).toEqual([]);
    expect(
      missingFor({ category: 'Bags', colors: ['black'], fabrics: ['nylon'], measurements: { size: 'Small' } })
    ).toEqual([]);
  });

  it('does not ask for the length of a bodysuit', () => {
    expect(
      missingFor({ title: 'Lace Bodysuit', category: 'Tops', colors: ['black'], fabrics: ['lace'] })
    ).toEqual(['neckline']);
  });
});
