import * as db from '../database';
import { type OutfitFeedback, type OutfitGrade, OUTFIT_VERDICTS, type PictureGrade } from '../domain';
import { parseStringList, parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';
import { createReferenceRefresher } from './outfitItems';
import { getSavedPictures, outfitKey } from './outfitPictures';

interface GradablePicture {
  id: string;
  imageUrl: string;
  grade?: PictureGrade;
}

/** Something that the app made, to look at again and grade. */
interface PastOutfit {
  /** Missing for a picture of an outfit that the app did not make, or made before it kept them. */
  outfitId?: string;
  itemIds: string[];
  itemTitles: string[];
  createdAt: string;
  prompt?: string;
  justification?: string;
  /** With the hair tip, which is graded like the others. */
  stylingSuggestions: string[];
  grade?: OutfitGrade;
  /** The newest one, if there is any. */
  picture?: GradablePicture;
  /** What they said when they first saw it. */
  feedback?: Pick<OutfitFeedback, 'type' | 'feedback'>;
}

/** Grading is for the few people who help to improve the app. Everyone's outfits are kept, but only they see this. */
async function requireGrader(userId: string): Promise<void> {
  const { can_grade: canGrade } = await db.getUserData(userId);
  if (!canGrade) {
    throw new RequestError(403, 'Grading is not turned on for your account.');
  }
}

/** Every outfit that the app made, newest first, and then the pictures of other outfits. */
export async function listPastOutfits(userId: string): Promise<PastOutfit[]> {
  await requireGrader(userId);
  const [wardrobe, shown, outfitGrades, feedback, pictures] = await Promise.all([
    db.getItemsByUser(userId),
    db.getShownOutfits(userId),
    db.getOutfitGrades(userId),
    db.getFeedback(userId),
    loadGradablePictures(userId),
  ]);
  const refresh = createReferenceRefresher(wardrobe);
  const pictureOf = new Map(pictures.map(({ itemIds, picture }) => [outfitKey(itemIds), picture]));
  // Oldest first, so that the latest one about the same outfit is kept
  const feedbackOn = new Map(feedback.reverse().map(entry => [outfitKey(entry.itemIds), entry]));

  const outfits = shown.map(({ id, hairTip, ...outfit }) => {
    const entry = feedbackOn.get(outfitKey(outfit.itemIds));
    return {
      ...outfit,
      ...refresh(outfit),
      stylingSuggestions: withHairTip(outfit.stylingSuggestions, hairTip),
      outfitId: id,
      grade: outfitGrades.get(id),
      picture: pictureOf.get(outfitKey(outfit.itemIds)),
      feedback: entry && { type: entry.type, feedback: entry.feedback },
    };
  });
  const shownKeys = new Set(shown.map(({ itemIds }) => outfitKey(itemIds)));
  const others = pictures
    .filter(({ itemIds }) => !shownKeys.has(outfitKey(itemIds)))
    .map(({ itemIds, createdAt, picture }) => ({ ...refresh({ itemIds }), createdAt, picture, stylingSuggestions: [] }));
  return [...outfits, ...others];
}

const withHairTip = (suggestions: string[], hairTip?: string): string[] => (hairTip ? [...suggestions, hairTip] : suggestions);

async function loadGradablePictures(userId: string) {
  const [pictures, grades] = await Promise.all([getSavedPictures(userId), db.getPictureGrades(userId)]);
  return pictures.flatMap(({ id, imageUrl, itemIds, createdAt }) =>
    imageUrl ? { itemIds, createdAt, picture: { id, imageUrl, grade: grades.get(id) } } : []
  );
}

interface GradeForm {
  verdict?: unknown;
  fitsRequest?: unknown;
  unwantedSuggestions?: unknown;
  note?: unknown;
}

export async function gradeOutfit(userId: string, outfitId: string, form: GradeForm): Promise<OutfitGrade> {
  await requireGrader(userId);
  const outfit = (await db.getShownOutfits(userId)).find(({ id }) => id === outfitId);
  if (!outfit) {
    throw new RequestError(404, 'Outfit not found');
  }
  const unwanted = parseStringList(form.unwantedSuggestions);
  const grade: OutfitGrade = {
    verdict: OUTFIT_VERDICTS.find(verdict => verdict === form.verdict),
    fitsRequest: typeof form.fitsRequest === 'boolean' ? form.fitsRequest : undefined,
    unwantedSuggestions: withHairTip(outfit.stylingSuggestions, outfit.hairTip).filter(suggestion => unwanted.includes(suggestion.trim())),
    note: parseText(form.note) || undefined,
  };
  const isEmpty = !grade.verdict && grade.fitsRequest === undefined && !grade.note && grade.unwantedSuggestions.length === 0;
  if (isEmpty) {
    throw new RequestError(400, 'Answer at least one question about the outfit.');
  }
  await db.saveOutfitGrade(userId, outfitId, grade);
  return grade;
}

export async function gradePicture(
  userId: string,
  pictureId: string,
  form: { isRight?: unknown; problems?: unknown }
): Promise<PictureGrade> {
  await requireGrader(userId);
  if (typeof form.isRight !== 'boolean') {
    throw new RequestError(400, 'Say if the picture shows the outfit right.');
  }
  if (!(await db.getOutfitPictures(userId)).some(({ id }) => id === pictureId)) {
    throw new RequestError(404, 'Picture not found');
  }
  const grade: PictureGrade = { isRight: form.isRight, problems: form.isRight ? [] : parseStringList(form.problems) };
  await db.savePictureGrade(userId, pictureId, grade);
  return grade;
}
