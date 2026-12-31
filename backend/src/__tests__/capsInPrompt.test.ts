import type { WardrobeItem } from '../domain';
import { buildStylistMessages } from '../services/outfitGenerators/stylistPrompt';

function writePrompt(details: Partial<WardrobeItem>): string {
  const wardrobe: WardrobeItem[] = [{ id: 'hat', title: 'Hat', category: 'Accessories', createdAt: '2026-01-01T00:00:00Z', ...details }];
  const [, message] = buildStylistMessages({
    wardrobe, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits: [], seenOutfits: [], onlyLikesBlack: false,
  }, 5, true);
  return String(message.content);
}

it('tells the AI that a cap is worn for style, when they own one', () => {
  expect(writePrompt({ subCategory: 'Baseball Cap', warmth: 'lightweight' })).toContain('# Caps and hats');
});

it('says nothing about style for hats that are only for warmth', () => {
  expect(writePrompt({ subCategory: 'Beanie', warmth: 'warm' })).not.toContain('# Caps and hats');
  expect(writePrompt({ subCategory: 'Hat', warmth: 'warm' })).not.toContain('# Caps and hats');
});
