import { useQuery } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPost } from '../utils/api';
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

/** The user's likes and dislikes. `send` and `remove` throw an error whose message can be shown. */
export function useOutfitFeedback() {
  const { data, refetch } = useQuery({ queryKey: ['outfit feedback'], queryFn: loadFeedback });

  const send = async (feedback: Omit<OutfitFeedback, 'id' | 'createdAt'>) => {
    const response = await apiPost('/api/outfits/feedback', feedback);
    if (!response.ok) {
      const { error } = await response.json();
      throw new Error(error || 'Failed to save feedback');
    }
    await refetch();
  };

  const remove = async (id: string) => {
    const response = await apiDelete(`/api/outfits/feedback/${id}`);
    if (!response.ok) {
      throw new Error('Failed to delete feedback');
    }
    await refetch();
  };

  return { history: data ?? NO_FEEDBACK, send, remove };
}
