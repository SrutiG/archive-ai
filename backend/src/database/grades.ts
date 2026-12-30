import type { OutfitGrade, OutfitVerdict, PictureGrade } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface OutfitGradeRow {
  outfit_id: string;
  verdict: OutfitVerdict | null;
  fits_request: boolean | null;
  unwanted_suggestions: string;
  note: string | null;
}

/** By the id of the outfit. */
export async function getOutfitGrades(userId: string): Promise<Map<string, OutfitGrade>> {
  const rows = await database.query<OutfitGradeRow>('SELECT * FROM outfit_grades WHERE user_id = $1', [userId]);
  return new Map(
    rows.map(row => [
      row.outfit_id,
      {
        verdict: row.verdict ?? undefined,
        fitsRequest: row.fits_request ?? undefined,
        unwantedSuggestions: readList(row.unwanted_suggestions),
        note: row.note ?? undefined,
      },
    ])
  );
}

/** Replaces the earlier grade of the outfit, if it has one. */
export async function saveOutfitGrade(userId: string, outfitId: string, grade: OutfitGrade): Promise<void> {
  const row = {
    outfit_id: outfitId,
    user_id: userId,
    verdict: grade.verdict,
    fits_request: grade.fitsRequest,
    unwanted_suggestions: toJson(grade.unwantedSuggestions),
    note: grade.note,
    created_at: new Date().toISOString(),
  };
  await insertRows('outfit_grades', [row], { replaceOn: 'outfit_id' });
}

/** By the id of the picture. */
export async function getPictureGrades(userId: string): Promise<Map<string, PictureGrade>> {
  const rows = await database.query<{ picture_id: string; is_right: boolean; problems: string }>(
    'SELECT * FROM picture_grades WHERE user_id = $1',
    [userId]
  );
  return new Map(rows.map(row => [row.picture_id, { isRight: row.is_right, problems: readList(row.problems) }]));
}

/** Replaces the earlier grade of the picture, if it has one. */
export async function savePictureGrade(userId: string, pictureId: string, grade: PictureGrade): Promise<void> {
  const row = {
    picture_id: pictureId,
    user_id: userId,
    is_right: grade.isRight,
    problems: toJson(grade.problems),
    created_at: new Date().toISOString(),
  };
  await insertRows('picture_grades', [row], { replaceOn: 'picture_id' });
}
