import { keepSuitable } from '../domain/materials';
import { listSubCategoriesForCategory, resolveSubCategory } from '../wardrobeSubcategories';

const typeOf = (title: string, description?: string) => resolveSubCategory('Accessories', undefined, title, description);

it.each([
  ['Black Wool Beanie', 'Beanie'],
  ['Cream Knit Headband', 'Headband'],
  ['Fleece Ear Warmer', 'Headband'],
  ['Fluffy White Earmuffs', 'Earmuffs'],
  ['Long Plaid Scarf', 'Scarf'],
  ['Brown Leather Gloves', 'Gloves'],
  ['Red Mittens', 'Gloves'],
  ["Atlanta Dream Women's Baseball Cap", 'Baseball Cap'],
  ['Black Trucker Hat', 'Baseball Cap'],
  ['Tweed Newsboy Cap', 'Flat Cap'],
  ['Red Beret', 'Beret'],
  ['Straw Hats', 'Sun Hat'],
  ['Wide-Brim Wool Fedora', 'Hat'],
  ['Black Hat', 'Hat'],
  ['Knit Cap', 'Beanie'],
  ['Tortoise Hair Clip', 'Hair Accessory'],
])('files "%s" under %s, which the forms offer', (title, type) => {
  expect(typeOf(title)).toBe(type);
  expect(listSubCategoriesForCategory('Accessories')).toContain(type);
});

it('goes by the title before the description', () => {
  expect(typeOf('Wool Scarf', 'Goes with my gray beanie')).toBe('Scarf');
  expect(typeOf('Red One', 'A soft scarf for the winter')).toBe('Scarf');
});

it('does not see a hat in words such as "that"', () => {
  expect(typeOf('Key Ring', 'One that I take everywhere')).toBe('Other');
});

it.each(['Beanie', 'Headband', 'Earmuffs', 'Baseball Cap', 'Hat', 'Scarf', 'Gloves'] as const)('offers soft materials for %s, and no gems', subCategory => {
  const kind = { category: 'Accessories', subCategory };
  expect(keepSuitable(['wool', 'fleece', 'faux-fur', 'diamond'], kind)).toEqual(['wool', 'fleece', 'faux-fur']);
});
