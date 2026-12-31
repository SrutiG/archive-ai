import type { Check, CheckContext, CheckedOutfit } from './checks';

/** A style rule that the app keeps only as a sentence, written out so that code can check it. See README.md. */
export interface PersonalCheck {
  rule: string;
  /** Applies only to requests that mention this. */
  asked?: string;
  /** Broken by an outfit with a piece from every group. */
  pieces: string[][];
  /** Any of these puts it right. */
  unlessWith?: string[];
}

function isBroken({ asked, pieces, unlessWith = [] }: PersonalCheck, { items }: CheckedOutfit, { prompt = '' }: CheckContext): boolean {
  if (asked && !prompt.toLowerCase().includes(asked.toLowerCase())) return false;
  const hasAnyOf = (ids: string[]) => items.some(({ id }) => ids.includes(id));
  return pieces.every(hasAnyOf) && !hasAnyOf(unlessWith);
}

export const PERSONAL_CHECK: Check<CheckedOutfit> = {
  problem: 'breaks a style rule that the app keeps only as a sentence',
  appliesTo: ({ personalChecks = [] }) => personalChecks.length > 0,
  isBrokenBy: (outfit, context) => (context.personalChecks ?? []).some(check => isBroken(check, outfit, context)),
};
