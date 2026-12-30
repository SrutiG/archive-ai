import type { ReasoningEffort } from 'openai/resources/shared';

/**
 * The only place model names are defined.
 *
 * Check https://developers.openai.com/api/docs/deprecations before changing one.
 */
const TEXT_MODEL = 'gpt-6-luna';

/** Costs ten times as much. Used only where the user is finding out if it is worth that. */
const STRONG_TEXT_MODEL = 'gpt-6.1-terra';

/** US dollars per million tokens. */
export const TEXT_MODEL_PRICES: Record<string, { prompt: number; completion: number }> = {
  [TEXT_MODEL]: { prompt: 0.1, completion: 0.5 },
  [STRONG_TEXT_MODEL]: { prompt: 1, completion: 5 },
};

const IMAGE_MODEL = 'gpt-image-2.6-flare';

/** Copies a face more closely. At about the same price it takes two to three times as long. */
const PRECISE_IMAGE_MODEL = 'gpt-image-2.6-sunburst';

export interface AIFeatureConfig {
  model: string;
  reasoningEffort: ReasoningEffort;
  /** Caps hidden reasoning tokens as well as the visible answer, so leave headroom when reasoning is on. */
  maxOutputTokens: number;
  timeoutMs: number;
}

export const AI_FEATURES = {
  attributeExtraction: { model: TEXT_MODEL, reasoningEffort: 'none', maxOutputTokens: 600, timeoutMs: 30_000 },
  likelyFabrics: { model: TEXT_MODEL, reasoningEffort: 'none', maxOutputTokens: 4_000, timeoutMs: 45_000 },
  quickEntry: { model: TEXT_MODEL, reasoningEffort: 'none', maxOutputTokens: 3_000, timeoutMs: 45_000 },
  photoItems: { model: TEXT_MODEL, reasoningEffort: 'none', maxOutputTokens: 3_000, timeoutMs: 45_000 },
  productMetadata: { model: TEXT_MODEL, reasoningEffort: 'none', maxOutputTokens: 1_500, timeoutMs: 45_000 },
  listingCheck: { model: TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 3_000, timeoutMs: 45_000 },
  outfitStylist: { model: TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 12_000, timeoutMs: 90_000 },
  strongOutfitStylist: { model: STRONG_TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 12_000, timeoutMs: 90_000 },
  outfitGrader: { model: TEXT_MODEL, reasoningEffort: 'medium', maxOutputTokens: 8_000, timeoutMs: 120_000 },
  ruleSuggestions: { model: TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 4_000, timeoutMs: 60_000 },
  itemUpdates: { model: TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 4_000, timeoutMs: 45_000 },
  exploreSuggestions: { model: TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 8_000, timeoutMs: 60_000 },
  productSearch: { model: TEXT_MODEL, reasoningEffort: 'low', maxOutputTokens: 8_000, timeoutMs: 60_000 },
} as const satisfies Record<string, AIFeatureConfig>;

export type AIFeature = keyof typeof AI_FEATURES;

export interface PictureSettings {
  model: string;
  size: '1024x1024' | '1024x1536';
  quality: 'low' | 'medium' | 'high';
  output_format: 'webp';
  output_compression: number;
  background?: 'opaque';
  timeoutMs: number;
}

/** One picture per type and color of clothing. Costs about 4 cents each at this size and quality. */
export const EXAMPLE_PHOTO: PictureSettings = {
  model: IMAGE_MODEL,
  size: '1024x1024',
  quality: 'medium',
  output_format: 'webp',
  output_compression: 80,
  timeoutMs: 120_000,
};

/** One picture per outfit, when someone asks for it. Costs about 4 cents, plus almost 1 cent for each image sent. */
export const OUTFIT_PICTURE: PictureSettings = {
  ...EXAMPLE_PHOTO,
  size: '1024x1536',
  // Left to choose, the AI cuts the mannequin out when it is given photos
  background: 'opaque',
};

/** An outfit on the user themselves. Costs about 9 cents with two photos of them and three of clothes. */
export const PICTURE_OF_USER: PictureSettings = {
  ...OUTFIT_PICTURE,
  model: PRECISE_IMAGE_MODEL,
  quality: 'high',
};
