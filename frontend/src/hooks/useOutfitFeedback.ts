import { useQuery } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPost, apiPut } from '../utils/api';
import { readJson } from '../utils/readJson';

export type FeedbackType = 'like' | 'dislike';

export interface OutfitFeedback {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  type: FeedbackType;
  feedback?: string;
  createdAt: string;
  prompt?: string;
}

const NO_FEEDBACK: OutfitFeedback[] = [];

async function loadFeedback(): Promise<OutfitFeedback[]> {
  const entries = await readJson<OutfitFeedback[]>(apiGet('/api/outfits/feedback'));
  // Older entries can lack ids or titles
  return entries.map(entry => ({ ...entry, itemIds: entry.itemIds ?? [], itemTitles: entry.itemTitles ?? [] }));
}

async function requireSaved(response: Response): Promise<void> {
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error || 'Failed to save feedback');
  }
}

/** The user's likes and dislikes. `send`, `explain` and `remove` throw an error whose message can be shown. */
export function useOutfitFeedback() {
  const { data, refetch } = useQuery({ queryKey: ['outfit feedback'], queryFn: loadFeedback });

  /** Returns the id of the new entry. */
  const send = async (feedback: Omit<OutfitFeedback, 'id' | 'createdAt'>): Promise<string> => {
    const response = await apiPost('/api/outfits/feedback', feedback);
    await requireSaved(response);
    const { id }: OutfitFeedback = await response.json();
    await refetch();
    return id;
  };

  const explain = async (id: string, reason: string) => {
    await requireSaved(await apiPut(`/api/outfits/feedback/${id}`, { feedback: reason }));
    await refetch();
  };

  const remove = async (id: string) => {
    const response = await apiDelete(`/api/outfits/feedback/${id}`);
    if (!response.ok) {
      throw new Error('Failed to delete feedback');
    }
    await refetch();
  };

  return { history: data ?? NO_FEEDBACK, send, explain, remove };
}
