import type { SeenOutfit, WardrobeItem } from '../domain';
import { restFavorites } from '../domain/restedPieces';

const boots = (id: string, details: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id, title: id, category: 'Shoes', subCategory: 'Boots', warmth: 'warm', createdAt: '2026-01-01T00:00:00Z', ...details,
});
const seen = (times: number, ...pieces: WardrobeItem[]): SeenOutfit[] =>
  Array.from({ length: times }, () => ({ itemIds: pieces.map(({ id }) => id), worn: [] }));

const [FAVORITE, OTHER, UNSEEN] = [boots('favorite'), boots('other'), boots('unseen')];
const BOOTS = [FAVORITE, OTHER, UNSEEN];

describe('resting favorites', () => {
  it('leaves out the piece that was seen most, when there are others of its kind', () => {
    expect(restFavorites(BOOTS, [...seen(5, FAVORITE), ...seen(3, OTHER)], [])).toEqual([OTHER, UNSEEN]);
  });

  it('keeps a piece that nothing else can stand in for', () => {
    const wardrobe = [FAVORITE, OTHER, boots('thin boots', { warmth: 'lightweight' })];
    expect(restFavorites(wardrobe, seen(5, FAVORITE), [])).toEqual(wardrobe);
  });

  it('keeps every top, because another one may not go with the same layers', () => {
    const tops = BOOTS.map(piece => ({ ...piece, category: 'Tops' as const, subCategory: 'Sweaters' as const }));
    expect(restFavorites(tops, seen(5, FAVORITE), [])).toEqual(tops);
  });

  it('keeps a piece that was picked for this outfit', () => {
    expect(restFavorites(BOOTS, seen(5, FAVORITE), [FAVORITE])).toEqual(BOOTS);
  });

  it('keeps a piece that was only seen twice', () => {
    expect(restFavorites(BOOTS, seen(2, FAVORITE), [])).toEqual(BOOTS);
  });

  it('brings a favorite back after enough other outfits', () => {
    expect(restFavorites(BOOTS, [...seen(40, boots('sandals')), ...seen(5, FAVORITE)], [])).toEqual(BOOTS);
  });
});
