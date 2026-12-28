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
    expect(missingFor({ category: 'Tops' })).toEqual(['color', 'neckline', 'length', 'warmth', 'dressiness']);
    expect(missingFor({ category: 'Bottoms' })).toEqual(['color', 'length', 'rise', 'warmth', 'dressiness']);
    expect(missingFor({ category: 'Shoes' })).toEqual(['color', 'warmth', 'dressiness']);
    expect(missingFor({ category: 'Bags' })).toEqual(['color', 'size']);
    expect(missingFor({ category: 'Jewelry' })).toEqual(['color']);
  });

  it('asks about the material only when there is a guess to confirm', () => {
    const bag = { category: 'Bags', colors: ['black'], measurements: { size: 'Small' } } satisfies Partial<WardrobeItem>;
    expect(missingFor(bag)).toEqual([]);
    expect(missingFor({ ...bag, likelyFabrics: [] })).toEqual([]);
    expect(missingFor({ ...bag, likelyFabrics: ['nylon'] })).toEqual(['material']);
    expect(missingFor({ ...bag, likelyFabrics: ['nylon'], fabrics: ['leather'] })).toEqual([]);
  });

  it('does not ask about a guess that cannot be right', () => {
    const ring = { category: 'Jewelry', colors: ['silver'] } satisfies Partial<WardrobeItem>;
    expect(missingFor({ ...ring, likelyFabrics: ['synthetic'] })).toEqual([]);
    expect(missingFor({ ...ring, likelyFabrics: ['metal', 'pearl'] })).toEqual(['material']);
  });

  it('leaves out items that are complete', () => {
    expect(
      missingFor({ category: 'Tops', colors: ['black'], fabrics: ['silk'], silhouettes: ['v-neck', 'cropped'], warmth: 'lightweight', formalities: ['casual'] })
    ).toEqual([]);
    expect(
      missingFor({ category: 'Bags', colors: ['black'], fabrics: ['nylon'], measurements: { size: 'Small' } })
    ).toEqual([]);
  });

  it('does not ask for the length of a bodysuit', () => {
    expect(
      missingFor({ title: 'Lace Bodysuit', category: 'Tops', colors: ['black'], fabrics: ['lace'] })
    ).not.toContain('length');
  });
});
