import { useState } from 'react';
import type { WardrobeItem } from '../App';

/** One line of the outfit. It stays when its piece is taken off, so that the piece can be put back. */
export interface PieceSlot {
  key: string;
  /** Missing for a piece that the user added. */
  original?: WardrobeItem;
  /** Missing while nothing is worn there. */
  worn?: WardrobeItem;
}

const wornIn = (slots: PieceSlot[]): WardrobeItem[] => slots.flatMap(({ worn }) => worn ?? []);

/** What the user does to the pieces of an outfit before saving it. Nothing here costs money or leaves the page. */
export function useOutfitChange(original: WardrobeItem[], deletedIds: string[]) {
  const [steps, setSteps] = useState<PieceSlot[][]>(() => [
    original.map(item => ({ key: item.id, original: item, worn: deletedIds.includes(item.id) ? undefined : item })),
  ]);
  const slots = steps[steps.length - 1];
  const worn = wornIn(slots);

  const goTo = (next: PieceSlot[]) => setSteps(current => [...current, next]);
  const wear = (key: string, item: WardrobeItem | undefined) =>
    goTo(slots.map(slot => (slot.key === key ? { ...slot, worn: item } : slot)).filter(slot => slot.original || slot.worn));

  const isChanged = worn.length !== original.length || worn.some(({ id }) => !original.some(item => item.id === id));

  return {
    slots,
    worn,
    isChanged,
    canSave: isChanged && worn.length > 0,
    canUndo: steps.length > 1,
    /** The outfit after each step, the latest first, and last the one that the user started from. */
    earlier: [...steps.map(wornIn).reverse(), original],
    wear,
    add: (item: WardrobeItem) => goTo([...slots, { key: item.id, worn: item }]),
    undo: () => setSteps(current => current.slice(0, -1)),
  };
}
