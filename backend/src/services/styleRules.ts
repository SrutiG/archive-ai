import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import * as db from '../database';
import type { StyleRule } from '../domain';
import { RequestError } from '../shared/requestError';

/** Every rule goes in the prompt of every outfit request, so both limits keep that affordable. */
const MAX_RULES = 50;
export const MAX_TEXT_LENGTH = 200;

/** What the user decides about a rule. */
export type StyleRuleDraft = Pick<StyleRule, 'text' | 'neverTogether'>;

const ITEM_IDS = z.array(z.string()).min(1);
const RULE_FORM = z.object({
  text: z.string().trim().min(1).max(MAX_TEXT_LENGTH),
  neverTogether: z.tuple([ITEM_IDS, ITEM_IDS]).optional(),
});

export const listStyleRules = (userId: string): Promise<StyleRule[]> => db.getStyleRules(userId);

export async function addStyleRule(userId: string, form: unknown): Promise<StyleRule> {
  const details = await readForm(userId, form);
  if ((await db.getStyleRules(userId)).length >= MAX_RULES) {
    throw new RequestError(400, `You can have up to ${MAX_RULES} rules. Delete one first.`);
  }
  const rule: StyleRule = { ...details, id: uuidv4(), createdAt: new Date().toISOString() };
  await db.insertStyleRule(userId, rule);
  return rule;
}

export async function changeStyleRule(userId: string, ruleId: string, form: unknown): Promise<StyleRule> {
  const { id, createdAt } = await findOwnRule(userId, ruleId);
  const rule: StyleRule = { ...(await readForm(userId, form)), id, createdAt };
  await db.updateStyleRule(rule);
  return rule;
}

export async function removeStyleRule(userId: string, ruleId: string): Promise<void> {
  const { id } = await findOwnRule(userId, ruleId);
  await db.deleteStyleRule(id);
}

async function findOwnRule(userId: string, ruleId: string): Promise<StyleRule> {
  const rule = (await db.getStyleRules(userId)).find(({ id }) => id === ruleId);
  if (!rule) {
    throw new RequestError(404, 'Rule not found');
  }
  return rule;
}

async function readForm(userId: string, form: unknown): Promise<StyleRuleDraft> {
  const checked = RULE_FORM.safeParse(form);
  if (!checked.success) {
    throw new RequestError(400, `Write the rule in 1 to ${MAX_TEXT_LENGTH} characters, and choose items for both sides or neither.`);
  }
  const ownIds = new Set((await db.getItemsByUser(userId)).map(item => item.id));
  if (checked.data.neverTogether?.flat().some(id => !ownIds.has(id))) {
    throw new RequestError(400, 'A rule can only name items in your wardrobe.');
  }
  return checked.data;
}
