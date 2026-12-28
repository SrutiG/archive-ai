import type { WardrobeItem } from '../App';
import type { SuggestedKind, SuggestedPiece } from '../hooks/usePieceSuggestions';
import { apiDelete } from './api';
import { reportFailure } from './errorReports';
import { findItems } from './findItems';
import { toFormValues } from './itemForm';
import { addFoundItem } from './saveItem';

/** What the user said about one kind of piece. */
export interface KindAnswer {
  pickedTitles: string[];
  isDescribing: boolean;
  description: string;
  isNotOwned: boolean;
}

export const NO_ANSWER: KindAnswer = { pickedTitles: [], isDescribing: false, description: '', isNotOwned: false };

/** Something to add: a picture that was tapped, or a description. */
interface Pick {
  label: string;
  add: () => Promise<WardrobeItem[]>;
}

export const countPieces = (count: number): string => (count === 1 ? '1 piece' : `${count} pieces`);

export function picksFor(kind: SuggestedKind, answer: KindAnswer): Pick[] {
  if (answer.isNotOwned) {
    return [];
  }
  const picks = kind.pieces
    .filter(({ item }) => answer.pickedTitles.includes(item.title))
    .map(piece => ({ label: piece.item.title, add: () => addPiece(piece) }));
  const description = answer.isDescribing && answer.description.trim();
  return description ? [...picks, { label: `"${description}"`, add: () => addDescribed(kind, description) }] : picks;
}

/** Adds what it can, and names the rest. */
export async function addPicks(picks: Pick[]): Promise<{ added: WardrobeItem[]; failedLabels: string[] }> {
  const added: WardrobeItem[] = [];
  const failedLabels: string[] = [];
  const attempts = await Promise.allSettled(picks.map(({ add }) => add()));
  attempts.forEach((attempt, index) => {
    if (attempt.status === 'fulfilled') {
      added.push(...attempt.value);
      return;
    }
    reportFailure('Could not add a suggested piece', attempt.reason);
    failedLabels.push(picks[index].label);
  });
  return { added, failedLabels };
}

async function addPiece({ item }: SuggestedPiece): Promise<WardrobeItem[]> {
  return [await addFoundItem({ key: item.title, values: toFormValues(item), isMaterialGuessed: false })];
}

/** The server reads the description, so it is told what kind of piece it is about. */
async function addDescribed({ noun }: SuggestedKind, description: string): Promise<WardrobeItem[]> {
  const found = await findItems({ kind: 'list', text: `One ${noun}: ${description}` });
  if (found.length === 0) {
    throw new Error('Found no piece in the description');
  }
  return Promise.all(found.map(item => addFoundItem(item)));
}

export async function deleteItems(items: WardrobeItem[]): Promise<void> {
  const responses = await Promise.all(items.map(({ id }) => apiDelete(`/api/items/${id}`)));
  const failed = responses.find(({ ok, status }) => !ok && status !== 404);
  if (failed) {
    throw new Error(`Deleting failed with status ${failed.status}`);
  }
}
