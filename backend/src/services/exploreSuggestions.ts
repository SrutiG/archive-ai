import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import { describeSkin } from '../domain';
import type { ExploreSuggestion } from '../domain';
import { generateExploreSuggestions } from '../llmService';
import { getFeedbackSummary } from './feedback';
import { findSuggestionImage } from './suggestionImages';

const today = (): string => new Date().toDateString();

export async function getSuggestions(userId: string) {
  const lastUpdate = (await db.getExploreUpdate(userId)) || '';
  const suggestions: ExploreSuggestion[] = await db.getExploreSuggestions(userId);
  return { suggestions, lastUpdate, shouldUpdate: lastUpdate !== today() };
}

/** Generates new suggestions at most once a day, unless `force` is set. */
export async function refreshSuggestions(userId: string, force: boolean) {
  const { suggestions: current, lastUpdate, shouldUpdate } = await getSuggestions(userId);
  if (!force && !shouldUpdate && current.length > 0) {
    return { suggestions: current, lastUpdate, message: 'Suggestions already generated today' };
  }

  const suggestions = await generateSuggestions(userId);
  await db.deleteExploreSuggestions(userId);
  for (const suggestion of suggestions) {
    await db.insertExploreSuggestion(userId, suggestion);
  }
  await db.upsertExploreUpdate(userId, today());
  return { suggestions, lastUpdate: today() };
}

async function generateSuggestions(userId: string): Promise<ExploreSuggestion[]> {
  const feedback = await db.getFeedback(userId);
  const profile = (await db.getProfile(userId)) ?? {};
  const ideas = await generateExploreSuggestions(
    await db.getItemsByUser(userId),
    { ...profile, skinColor: describeSkin(profile) },
    feedback,
    await getFeedbackSummary(userId, feedback)
  );
  const createdAt = new Date().toISOString();
  return Promise.all(
    ideas.map(async idea => ({
      ...idea,
      id: uuidv4(),
      imageUrl: await findSuggestionImage(idea),
      createdAt,
    }))
  );
}
