import type { OutfitFeedback, SavedOutfit, WardrobeItem } from '../domain';
import { buildStylistMessages } from '../services/outfitGenerators/stylistPrompt';
import type { OutfitBrief } from '../services/outfitGenerators';

const CREATED_AT = '2026-01-01T00:00:00Z';
const piece = (id: string, category: WardrobeItem['category']): WardrobeItem => ({ id, title: id, category, createdAt: CREATED_AT });
const savedOutfit = (...itemIds: string[]): SavedOutfit => ({ id: itemIds.join(), itemIds, itemTitles: itemIds, createdAt: CREATED_AT, saved: true });
const rated = (type: OutfitFeedback['type'], ...itemIds: string[]): OutfitFeedback => ({ id: itemIds.join(), itemIds, itemTitles: itemIds, type, createdAt: CREATED_AT });

const WARDROBE = [piece('skirt', 'Bottoms'), piece('tee', 'Tops'), piece('sandals', 'Shoes'), piece('boots', 'Shoes'), piece('sneakers', 'Shoes')];

function writePrompt(opinions: Partial<OutfitBrief>): string {
  const [, message] = buildStylistMessages({
    wardrobe: WARDROBE, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits: [], seenOutfits: [], onlyLikesBlack: false, ...opinions,
  }, 5, true);
  return String(message.content);
}

describe('shoes that they liked with a piece', () => {
  it('names the shoes of outfits that they saved or liked', () => {
    const prompt = writePrompt({ savedOutfits: [savedOutfit('tee', 'skirt', 'boots')], feedback: [rated('like', 'skirt', 'sandals')] });
    expect(prompt).toContain('1. skirt | Bottoms | liked with shoes: 3, 4');
    expect(prompt).toContain('# Shoes');
  });

  it('reads old likes that only point to the saved outfit', () => {
    const like = { ...rated('like'), outfit: savedOutfit('skirt', 'boots') };
    expect(writePrompt({ feedback: [like] })).toContain('liked with shoes: 4');
  });

  it('does not take a dislike for a match', () => {
    expect(writePrompt({ feedback: [rated('dislike', 'skirt', 'sneakers')] })).not.toContain('liked with shoes');
  });

  it('leaves out a pair that they ruled out later', () => {
    const rule = { id: 'rule', text: 'No boots with the skirt', neverTogether: [['boots'], ['skirt']] as [string[], string[]], createdAt: CREATED_AT };
    const prompt = writePrompt({ savedOutfits: [savedOutfit('skirt', 'boots'), savedOutfit('skirt', 'sandals')], styleRules: [rule] });
    expect(prompt).toContain('liked with shoes: 3\n');
  });

  it('says nothing about shoes before they have liked any', () => {
    expect(writePrompt({})).not.toContain('# Shoes');
  });
});
