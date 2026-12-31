import type { SeenOutfit, WardrobeItem } from '../domain';
import type { OutfitBrief } from '../services/outfitGenerators';
import { buildStylistMessages } from '../services/outfitGenerators/stylistPrompt';

const item = (id: string, details: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id, title: `Item ${id}`, category: 'Tops', createdAt: '2026-01-01T00:00:00Z', ...details,
});

const FAVORITES = Array.from({ length: 44 }, (_, index) => item(`top ${index + 1}`));
const CAP = item('cap', { category: 'Accessories', subCategory: 'Baseball Cap' });
const WARDROBE = [...FAVORITES, CAP];
const CAP_NUMBER = WARDROBE.length;

const seen = (times: number, pieces: WardrobeItem[]): SeenOutfit[] =>
  Array.from({ length: times }, () => ({ itemIds: pieces.map(({ id }) => id), worn: [] }));

function readNeglected(details: Partial<OutfitBrief>): number[] {
  const brief: OutfitBrief = {
    wardrobe: WARDROBE, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits: [], seenOutfits: [], onlyLikesBlack: false,
    ...details,
  };
  const prompt = String(buildStylistMessages(brief, 6, true)[1].content);
  const numbers = /leave them out: ([\d, ]+)\./.exec(prompt)?.[1];
  return numbers ? numbers.split(', ').map(Number) : [];
}

describe('pieces that outfits leave out', () => {
  it('are named to the AI, the least seen first', () => {
    const neglected = readNeglected({ seenOutfits: [...seen(20, FAVORITES), ...seen(5, FAVORITES.slice(1))] });
    expect(neglected).toHaveLength(15);
    expect(neglected.slice(0, 2)).toEqual([CAP_NUMBER, 1]);
  });

  it('are not named before there are enough outfits to tell', () => {
    expect(readNeglected({ seenOutfits: seen(19, FAVORITES) })).toEqual([]);
  });

  it('are not named for a small wardrobe', () => {
    expect(readNeglected({ wardrobe: WARDROBE.slice(1), seenOutfits: seen(20, FAVORITES) })).toEqual([]);
  });

  it('do not include what is comfortable for only a few minutes', () => {
    const wardrobe = [...FAVORITES, { ...CAP, comfort: 'few-minutes' as const }];
    expect(readNeglected({ wardrobe, seenOutfits: seen(20, FAVORITES) })).not.toContain(CAP_NUMBER);
  });
});
