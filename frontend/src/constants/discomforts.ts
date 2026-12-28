import { HAT_TYPES } from './hats';
import type { ItemKind } from '../utils/questionFit';

const TOP = [
  'Itchy', 'Tight at the neck', 'Tight in the arms', 'Digs in', 'Hard to move in', 'Seams or tags', 'Clingy', 'Rides up',
  'Needs constant fixing', 'Too hot',
];
const BOTTOM = [
  'Itchy', 'Tight at the waist', 'Digs in', 'Hard to sit in', 'Hard to move in', 'Seams or tags', 'Clingy', 'Rides up',
  'Slides down', 'Heavy', 'Too hot',
];
const DRESS = [
  'Itchy', 'Digs in', 'Closed in', 'Hard to sit in', 'Hard to move in', 'Seams or tags', 'Clingy', 'Rides up', 'Heavy',
  'Needs constant fixing', 'Too hot',
];
const OUTERWEAR = ['Heavy', 'Stiff', 'Tight in the shoulders', 'Hard to move in', 'Itchy', 'Closed in', 'Seams or tags', 'Too hot'];
const UNDER_CLOTHES = ['Itchy', 'Digs in', 'Seams or tags', 'Rides up', 'Slides down', 'Needs constant fixing', 'Too hot'];

const SHOES = [
  'Gives blisters', 'Pinches my toes', 'Hurts my arches', 'Hard soles', 'Stiff', 'Heavy', 'Slips off', 'Hard to walk in', 'Too hot',
];
const HIGH_HEELS = ['Heel too high', ...SHOES];

const LEGWEAR = ['Itchy', 'Digs in', 'Slides down', 'Seams or tags', 'Too tight', 'Too hot'];
const HEADWEAR = ['Itchy', 'Squeezes my head', 'Slips off', 'Messes up my hair', 'Too hot'];
const WRIST = ['Heavy', 'Irritates my skin', 'Too tight', 'Slides around', 'Catches on things', 'Noisy'];
const SMALL_PIECE = ['Itchy', 'Digs in', 'Heavy', 'Too tight', 'Needs constant fixing'];

/** Looked up by type first, and then by category. Saved in these words, because the user can add their own. */
const DISCOMFORTS: Record<string, string[]> = {
  Tops: TOP,
  Bottoms: BOTTOM,
  Dresses: DRESS,
  'Dresses & One-Pieces': DRESS,
  Overalls: ['Straps dig in', ...DRESS.filter(discomfort => discomfort !== 'Rides up')],
  Outerwear: OUTERWEAR,
  Activewear: TOP,
  Leggings: BOTTOM,
  Joggers: BOTTOM,
  Shorts: BOTTOM,
  Skirt: BOTTOM,
  Pants: BOTTOM,
  'Underwear & Sleepwear': UNDER_CLOTHES,
  Swimwear: UNDER_CLOTHES.filter(discomfort => discomfort !== 'Too hot'),

  Shoes: SHOES,
  Boots: ['Tight on my calves', ...HIGH_HEELS],
  Heels: HIGH_HEELS,
  Sandals: ['Straps dig in', 'Gives blisters', 'Heel too high', 'Hurts my arches', 'Hard soles', 'Slips off', 'Hard to walk in'],

  Jewelry: ['Heavy', 'Irritates my skin', 'Too tight', 'Catches on things'],
  Necklace: ['Heavy', 'Irritates my skin', 'Too tight', 'Pulls my hair', 'Tangles'],
  Earrings: ['Heavy', 'Irritates my ears', 'Pinches', 'Catches on things', 'Noisy'],
  Ring: ['Too tight', 'Irritates my skin', 'Slides around', 'Catches on things'],
  Bracelet: WRIST,
  Watch: WRIST,

  Accessories: SMALL_PIECE,
  Belt: ['Digs in', 'Hard to sit in', 'Stiff', 'Slides around', 'Needs constant fixing'],
  Tie: ['Tight at the neck', 'Itchy', 'Needs constant fixing'],
  Scarf: ['Itchy', 'Closed in', 'Too hot', 'Heavy', 'Needs constant fixing'],
  Gloves: ['Itchy', 'Too tight', 'Seams or tags', 'Hard to use my hands', 'Too hot'],
  Tights: LEGWEAR,
  Socks: LEGWEAR,
  Beanie: HEADWEAR,
  Headband: HEADWEAR,
  Earmuffs: HEADWEAR,
  ...Object.fromEntries(HAT_TYPES.map(type => [type, HEADWEAR])),
  Sunglasses: ['Pinches my nose', 'Squeezes my head', 'Slides down', 'Heavy'],
  'Hair Accessory': ['Pulls my hair', 'Digs in', 'Slips out', 'Heavy'],
};

/** Tells these words from the user's own, which belong in the Other box. */
const EVERY_DISCOMFORT = new Set(Object.values(DISCOMFORTS).flat());

/** What could bother someone about this kind of item. Keeps what was saved before, such as "Digs in" on shoes. */
export function getDiscomfortChoices({ category, subCategory = '' }: ItemKind, saved: string[]) {
  const offered = DISCOMFORTS[subCategory] ?? DISCOMFORTS[category] ?? SMALL_PIECE;
  const alreadySaved = saved.filter(discomfort => EVERY_DISCOMFORT.has(discomfort));
  return [...new Set([...offered, ...alreadySaved])].map(value => ({ value }));
}
