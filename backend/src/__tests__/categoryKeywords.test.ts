import { findCategoryInText, findCategoryInTitle } from '../domain/categoryKeywords';

it.each([
  ['Silver Chain Necklace', 'Jewelry'],
  ['Shirt Dress', 'Dresses'],
  ['Leather Belt Bag', 'Bags'],
  ['Short Sleeve Tee', 'Tops'],
  ['Denim Jacket with Belt', 'Outerwear'],
  ['Pleated Skirts', 'Bottoms'],
  ['Metallic Gray Overalls', 'Bottoms'],
  ['Cotton Coveralls', 'Dresses'],
  ['Fleece Onesie', 'Dresses'],
  ['Fluffy White Earmuffs', 'Accessories'],
  ['Red Mittens', 'Accessories'],
  ['Fleece Ear Warmer', 'Accessories'],
  ['Spring Something', undefined],
])('files "%s" under %s', (title, category) => {
  expect(findCategoryInTitle(title)).toBe(category);
});

it('goes by the first item that a description names', () => {
  expect(findCategoryInText('Ankle boots to wear with jeans')).toBe('Shoes');
});
