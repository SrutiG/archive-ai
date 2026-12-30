import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPut } from '../utils/api';
import { readJson } from '../utils/readJson';

export type OutfitVerdict = 'wear' | 'style' | 'anyone';

export interface OutfitGrade {
  verdict?: OutfitVerdict;
  fitsRequest?: boolean;
  /** Word for word. */
  unwantedSuggestions: string[];
  note?: string;
}

export interface PictureGrade {
  isRight: boolean;
  problems: string[];
}

/** An outfit that the app made. Only a picture, without an `outfitId`, when the user put the outfit together. */
export interface PastOutfit {
  outfitId?: string;
  itemIds: string[];
  itemTitles: string[];
  createdAt: string;
  prompt?: string;
  justification?: string;
  stylingSuggestions: string[];
  grade?: OutfitGrade;
  picture?: { id: string; imageUrl: string; grade?: PictureGrade };
  feedback?: { type: 'like' | 'dislike'; feedback?: string };
}

/** What the user answered. Missing for a part that they said nothing about. */
export interface Grades {
  outfit?: OutfitGrade;
  picture?: PictureGrade;
}

const PAST_OUTFITS = ['past outfits'];
const BASE = '/api/past-outfits';

export const pastOutfitKey = ({ outfitId, picture }: PastOutfit): string => outfitId ?? picture?.id ?? '';

async function putGrade(path: string, grade: OutfitGrade | PictureGrade): Promise<void> {
  const response = await apiPut(`${BASE}/${path}/grade`, grade);
  if (!response.ok) {
    throw new Error(`Saving a grade failed with status ${response.status}`);
  }
}

/** Everything the app made for the user, with their grades. `save` throws when a grade was not saved. */
export function usePastOutfits() {
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useQuery({
    queryKey: PAST_OUTFITS,
    queryFn: () => readJson<PastOutfit[]>(apiGet(BASE)),
    // A round is fixed when it starts, so each visit has to start with what the app made since the last one
    gcTime: 0,
  });

  const save = async (outfit: PastOutfit, grades: Grades) => {
    const { outfitId, picture } = outfit;
    await Promise.all([
      outfitId && grades.outfit && putGrade(outfitId, grades.outfit),
      picture && grades.picture && putGrade(`pictures/${picture.id}`, grades.picture),
    ]);
    const graded: PastOutfit = {
      ...outfit,
      grade: grades.outfit ?? outfit.grade,
      picture: picture && { ...picture, grade: grades.picture ?? picture.grade },
    };
    queryClient.setQueryData<PastOutfit[]>(PAST_OUTFITS, outfits =>
      outfits?.map(other => (pastOutfitKey(other) === pastOutfitKey(outfit) ? graded : other))
    );
  };

  return { outfits: data, loadFailed: isError, reload: refetch, save };
}
