import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { OutfitFeedback, SavedOutfit } from '../domain';
import { normalizeTitleKey } from '../domain/titles';
import { summarizeFeedbackSignals, type FeedbackSignalSummary } from '../outfitFeedback';
import { parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';
import { computeMetricsFromWardrobeItems } from '../styleMetrics';
import { createReferenceRefresher, requireOutfitItems, type ItemReferences } from './outfitItems';

interface FeedbackToSave extends ItemReferences {
  type?: unknown;
  feedback?: string;
  prompt?: string;
}

export async function listFeedback(userId: string): Promise<OutfitFeedback[]> {
  const entries: OutfitFeedback[] = await db.getFeedback(userId);
  const refresh = createReferenceRefresher(await db.getItemsByUser(userId));

  return entries.map(entry => {
    if (!entry.outfit) {
      return { ...entry, ...refresh(entry) };
    }
    const references = refresh(entry.outfit);
    return {
      ...entry,
      ...references,
      styleMetrics: entry.styleMetrics ?? entry.outfit.styleMetrics ?? null,
      outfit: { ...entry.outfit, ...references },
    };
  });
}

/** Records a like or dislike, with a hidden copy of the outfit that it is about. */
export async function saveFeedback(userId: string, request: FeedbackToSave): Promise<OutfitFeedback> {
  const { type } = request;
  if (type !== 'like' && type !== 'dislike') {
    throw new RequestError(400, 'Feedback type must be "like" or "dislike"');
  }
  const items = requireOutfitItems(await db.getItemsByUser(userId), request, 'save feedback');

  const outfit: SavedOutfit = {
    id: uuidv4(),
    itemIds: items.map(item => item.id),
    itemTitles: items.map(item => item.title),
    createdAt: new Date().toISOString(),
    prompt: request.prompt || undefined,
    styleMetrics: computeMetricsFromWardrobeItems(items),
    saved: false,
  };
  await db.insertSavedOutfit(userId, outfit);

  const feedback: OutfitFeedback = {
    id: uuidv4(),
    itemIds: outfit.itemIds,
    itemTitles: outfit.itemTitles,
    type,
    feedback: request.feedback || undefined,
    createdAt: outfit.createdAt,
    prompt: outfit.prompt,
    styleMetrics: outfit.styleMetrics,
    outfitId: outfit.id,
    outfit,
  };
  await db.insertFeedback(userId, feedback);
  await rebuildFeedbackSummary(userId, await db.getFeedback(userId));
  return feedback;
}

/** Adds why the user liked or disliked an outfit, once they have already said that they did. */
export async function explainFeedback(userId: string, feedbackId: string, reason: unknown): Promise<void> {
  const text = parseText(reason);
  if (!text) {
    throw new RequestError(400, 'Say what you think of the outfit.');
  }
  await requireOwnFeedback(userId, feedbackId);
  await db.updateFeedbackReason(feedbackId, text);
  await rebuildFeedbackSummary(userId, await db.getFeedback(userId));
}

async function requireOwnFeedback(userId: string, feedbackId: string): Promise<void> {
  const entries: OutfitFeedback[] = await db.getFeedback(userId);
  if (!entries.some(entry => entry.id === feedbackId)) {
    throw new RequestError(404, 'Feedback not found');
  }
}

export async function deleteFeedback(userId: string, feedbackId: string): Promise<void> {
  await requireOwnFeedback(userId, feedbackId);
  await db.deleteFeedback(feedbackId);
  await rebuildFeedbackSummary(userId, await db.getFeedback(userId));
}

/** What the user's likes and dislikes have in common, for use in AI prompts. */
export async function getFeedbackSummary(
  userId: string,
  feedback: OutfitFeedback[]
): Promise<FeedbackSignalSummary | null> {
  return (await db.getFeedbackSummary(userId)) ?? rebuildFeedbackSummary(userId, feedback);
}

async function rebuildFeedbackSummary(
  userId: string,
  feedback: OutfitFeedback[]
): Promise<FeedbackSignalSummary | null> {
  const summary = summarizeFeedbackSignals(feedback, normalizeTitleKey);
  if (summary) {
    await db.upsertFeedbackSummary(userId, summary);
  } else {
    await db.deleteFeedbackSummary(userId);
  }
  return summary;
}
