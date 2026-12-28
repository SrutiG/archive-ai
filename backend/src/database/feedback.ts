import type { OutfitFeedback } from '../domain';
import { normalizeFeedbackSummaryPayload, type FeedbackSignalSummary } from '../outfitFeedback';
import type { StyleMetrics } from '../styleMetricsTypes';
import { database } from './connection';
import { deleteRow, insertRows, readJson, readList, toJson, updateRow } from './rows';

interface FeedbackRow {
  id: string;
  outfit_id: string | null;
  item_ids: string | null;
  item_titles: string;
  type: OutfitFeedback['type'];
  feedback: string | null;
  prompt: string | null;
  style_metrics: unknown;
  created_at: string;
  outfit_item_ids: string | null;
  outfit_item_titles: string | null;
  outfit_prompt: string | null;
  outfit_notes: string | null;
  outfit_style_metrics: unknown;
  outfit_created_at: string | null;
  outfit_saved: boolean | null;
}

/** The user's likes and dislikes, each with the outfit it is about. */
export async function getFeedback(userId: string): Promise<OutfitFeedback[]> {
  const rows = await database.query<FeedbackRow>(
    `SELECT f.*,
            o.item_ids AS outfit_item_ids,
            o.item_titles AS outfit_item_titles,
            o.prompt AS outfit_prompt,
            o.notes AS outfit_notes,
            o.style_metrics AS outfit_style_metrics,
            o.created_at AS outfit_created_at,
            o.saved AS outfit_saved
     FROM outfit_feedback f
     LEFT JOIN saved_outfits o ON f.outfit_id = o.id
     WHERE f.user_id = $1
     ORDER BY f.created_at DESC`,
    [userId]
  );
  return rows.map(toFeedback);
}

export async function insertFeedback(userId: string, feedback: OutfitFeedback): Promise<void> {
  await insertRows('outfit_feedback', [
    {
      id: feedback.id,
      user_id: userId,
      outfit_id: feedback.outfitId,
      item_ids: toJson(feedback.itemIds),
      item_titles: toJson(feedback.itemTitles),
      type: feedback.type,
      feedback: feedback.feedback,
      prompt: feedback.prompt,
      style_metrics: toJson(feedback.styleMetrics),
      created_at: feedback.createdAt,
    },
  ]);
}

export async function updateFeedbackReason(feedbackId: string, reason: string): Promise<void> {
  await updateRow('outfit_feedback', feedbackId, { feedback: reason });
}

export async function deleteFeedback(feedbackId: string): Promise<void> {
  await deleteRow('outfit_feedback', feedbackId);
}

export async function updateFeedbackOutfitRefs(
  feedbackId: string,
  outfitId: string,
  metrics: StyleMetrics | null
): Promise<void> {
  await updateRow('outfit_feedback', feedbackId, { outfit_id: outfitId, style_metrics: toJson(metrics) });
}

export async function getFeedbackSummary(userId: string): Promise<FeedbackSignalSummary | null> {
  const [row] = await database.query<{ summary: unknown }>(
    'SELECT summary FROM user_feedback_summary WHERE user_id = $1',
    [userId]
  );
  return row ? normalizeFeedbackSummaryPayload(row.summary) : null;
}

export async function upsertFeedbackSummary(userId: string, summary: FeedbackSignalSummary): Promise<void> {
  const row = { user_id: userId, summary: toJson(summary), updated_at: new Date().toISOString() };
  await insertRows('user_feedback_summary', [row], { replaceOn: 'user_id' });
}

export async function deleteFeedbackSummary(userId: string): Promise<void> {
  await database.query('DELETE FROM user_feedback_summary WHERE user_id = $1', [userId]);
}

function toFeedback(row: FeedbackRow): OutfitFeedback {
  const outfitMetrics = readJson<StyleMetrics>(row.outfit_style_metrics);
  return {
    id: row.id,
    itemIds: readList(row.item_ids),
    itemTitles: readList(row.item_titles),
    type: row.type,
    feedback: row.feedback || undefined,
    prompt: row.prompt || undefined,
    styleMetrics: readJson<StyleMetrics>(row.style_metrics) ?? outfitMetrics,
    createdAt: row.created_at,
    outfitId: row.outfit_id || undefined,
    outfit: row.outfit_id
      ? {
          id: row.outfit_id,
          itemIds: readList(row.outfit_item_ids),
          itemTitles: readList(row.outfit_item_titles),
          prompt: row.outfit_prompt || undefined,
          notes: row.outfit_notes || undefined,
          styleMetrics: outfitMetrics,
          createdAt: row.outfit_created_at ?? row.created_at,
          saved: Boolean(row.outfit_saved),
        }
      : null,
  };
}
