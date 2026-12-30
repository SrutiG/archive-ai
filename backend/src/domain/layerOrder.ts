import type { WardrobeItem } from './wardrobeItem';

const START = 'Layers, from the inside out: ';
const NEXT = ', then ';

/** The styling suggestion that says in which order to put pieces on, the one next to the skin first. */
export const describeLayerOrder = (layers: WardrobeItem[]): string => `${START}${layers.map(({ title }) => title).join(NEXT)}.`;

/**
 * The pieces in that order. Read from the suggestions, because nothing else of the order is stored. None when no
 * suggestion gives it, or when a title no longer names exactly one piece.
 */
export function readLayerOrder(stylingSuggestions: string[], pieces: WardrobeItem[]): WardrobeItem[] {
  const suggestion = stylingSuggestions.find(text => text.startsWith(START));
  const titles = suggestion?.slice(START.length, -1).split(NEXT) ?? [];
  const layers = titles.map(title => pieces.filter(piece => piece.title === title));
  return layers.every(({ length }) => length === 1) ? layers.flat() : [];
}
