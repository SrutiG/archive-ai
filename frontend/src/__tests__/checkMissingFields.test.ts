import { describe, expect, it } from 'vitest';
import type { WardrobeItem } from '../App';
import { LEG_SHAPES } from '../constants/silhouetteGroups';
import { checkMissingFields } from '../utils/checkMissingFields';
import { askAbout, getAnswerOptions, toItemChange } from '../utils/missingFieldAnswers';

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
    expect(missingFor({ category: 'Tops' })).toEqual(['color', 'neckline', 'length', 'warmth', 'dressiness', 'comfort']);
    expect(missingFor({ category: 'Bottoms' })).toEqual(['color', 'length', 'rise', 'warmth', 'dressiness', 'comfort']);
    expect(missingFor({ category: 'Shoes' })).toEqual(['color', 'warmth', 'dressiness', 'comfort']);
    expect(missingFor({ category: 'Bags' })).toEqual(['color', 'size']);
    expect(missingFor({ category: 'Jewelry' })).toEqual(['color']);
  });

  it.each([
    ['Accessories', 'Belt'],
    ['Accessories', 'Sunglasses'],
    ['Accessories', 'Baseball Cap'],
    // Where a ring ends up when it is not saved as jewelry
    ['Accessories', 'Other'],
    ['Jewelry', 'Ring'],
    ['Bags', 'Tote'],
    ['Swimwear', 'Swimwear'],
  ])('does not ask how warm a piece is in %s, %s', (category, subCategory) => {
    expect(missingFor({ category, subCategory })).not.toContain('warmth');
  });

  it.each(['Beanie', 'Scarf', 'Gloves', 'Tights'])('asks how warm an accessory is that keeps you warm: %s', subCategory => {
    expect(missingFor({ category: 'Accessories', subCategory })).toContain('warmth');
  });

  it('asks how comfortable a baseball cap is', () => {
    expect(missingFor({ category: 'Accessories', subCategory: 'Baseball Cap' })).toContain('comfort');
  });

  it.each(['Swimwear', 'Underwear & Sleepwear'])('does not ask how dressy %s is', category => {
    expect(missingFor({ category })).not.toContain('dressiness');
  });

  it('asks about sandals and other shoes in words that fit them', () => {
    const labels = (kind: Partial<WardrobeItem>) => getAnswerOptions('warmth', item(kind)).map(({ label }) => label);
    const sandals = { title: 'Cork Sandals', category: 'Shoes', subCategory: 'Sandals' };
    expect(askAbout('warmth', item(sandals))).toBe('Would you wear your Cork Sandals on a hot day?');
    expect(labels(sandals)).toEqual(['Yes', 'No']);
    expect(labels({ category: 'Shoes', subCategory: 'Boots' })).toEqual(['Hot days', 'Mild days', 'Cold days']);
  });

  it('asks how high boots and heels are, and not sneakers', () => {
    const known: Partial<WardrobeItem> = { category: 'Shoes', colors: ['black'], warmth: 'medium', formalities: ['casual'], comfort: 'all-day' };
    expect(missingFor({ ...known, subCategory: 'Boots' })).toEqual(['heelHeight', 'bootHeight']);
    expect(missingFor({ ...known, subCategory: 'Heels' })).toEqual(['heelHeight']);
    expect(missingFor({ ...known, subCategory: 'Sneakers' })).toEqual([]);
    expect(missingFor({ ...known, subCategory: 'Boots', silhouettes: ['low-heel', 'knee-high'] })).toEqual([]);
  });

  it('adds an answer about the heel to what is known about the shoe', () => {
    const boots = item({ category: 'Shoes', subCategory: 'Boots', silhouettes: ['ankle-length'] });
    expect(toItemChange(boots, 'heelHeight', 'flat-heel')).toEqual({ silhouettes: ['ankle-length', 'flat-heel'] });
  });

  it('offers only lengths that suit the piece', () => {
    const lengthsOf = (subCategory: string) =>
      getAnswerOptions('length', item({ category: 'Bottoms', subCategory })).map(({ value }) => value);
    expect(lengthsOf('Skirt')).toContain('mini');
    expect(lengthsOf('Skirt')).not.toContain('ankle-length');
    expect(lengthsOf('Jeans')).toContain('ankle-length');
    expect(lengthsOf('Jeans')).not.toContain('mini');
    expect(missingFor({ category: 'Bottoms', subCategory: 'Shorts' })).not.toContain('length');
  });

  it('asks for the length of overalls, but not where the waist sits', () => {
    expect(missingFor({ category: 'Bottoms', subCategory: 'Overalls' })).toEqual(['color', 'length', 'legShape', 'warmth', 'dressiness', 'comfort']);
  });

  it.each(['Pants', 'Jeans', 'Joggers', 'Overalls'])('asks for the leg shape of %s', subCategory => {
    expect(missingFor({ category: 'Bottoms', subCategory })).toContain('legShape');
    expect(missingFor({ category: 'Bottoms', subCategory, silhouettes: ['wide-leg'] })).not.toContain('legShape');
  });

  it.each(['Skirt', 'Shorts', 'Leggings'])('does not ask for the leg shape of %s', subCategory => {
    expect(missingFor({ category: 'Bottoms', subCategory })).not.toContain('legShape');
  });

  it('offers every leg shape, and adds the answer to what is known about the piece', () => {
    const pants = item({ title: 'Linen Pants', category: 'Bottoms', subCategory: 'Pants', silhouettes: ['full-length'] });
    expect(askAbout('legShape', pants)).toBe('What shape are the legs of your Linen Pants?');
    expect(getAnswerOptions('legShape', pants).map(({ value }) => value).sort()).toEqual([...LEG_SHAPES].sort());
    expect(toItemChange(pants, 'legShape', 'barrel-leg')).toEqual({ silhouettes: ['full-length', 'barrel-leg'] });
  });

  it.each<Partial<WardrobeItem>>([
    { category: 'Tops', subCategory: 'Sweaters' },
    { category: 'Tops', subCategory: 'Button-Ups' },
    { category: 'Outerwear', subCategory: 'Vest' },
    { category: 'Outerwear', subCategory: 'Jacket', title: 'Merino Cardigan' },
    { category: 'Tops', subCategory: 'Tees', sheerness: 'sheer' },
    { category: 'Bottoms', subCategory: 'Skirt', sheerness: 'semi-sheer' },
  ])('asks how %o is layered', kind => {
    expect(missingFor(kind)).toContain('layering');
    expect(missingFor({ ...kind, layering: 'alone' })).not.toContain('layering');
  });

  it.each<Partial<WardrobeItem>>([
    { category: 'Tops', subCategory: 'Tees', sheerness: 'opaque' },
    { category: 'Outerwear', subCategory: 'Coat' },
    { category: 'Accessories', subCategory: 'Tights', sheerness: 'sheer' },
  ])('does not ask how %o is layered', kind => {
    expect(missingFor(kind)).not.toContain('layering');
  });

  it('does not ask for the neckline of a strapless top', () => {
    expect(missingFor({ category: 'Tops', silhouettes: ['strapless'] })).not.toContain('neckline');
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
      missingFor({ category: 'Tops', colors: ['black'], fabrics: ['silk'], silhouettes: ['v-neck', 'cropped'], warmth: 'lightweight', formalities: ['casual'], comfort: 'all-day' })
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
