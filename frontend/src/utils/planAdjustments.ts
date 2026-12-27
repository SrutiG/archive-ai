import { BOLDNESS_CHOICES, FORMALITY_CHOICES, type OutfitPlan } from './outfitPlan';

export interface PlanAdjustment {
  label: string;
  plan: OutfitPlan;
}

/** Where a scale starts when the user did not answer: Dressy casual and Balanced. */
const MIDDLE = 1;

const DRESS_WARMER = 'dress warmer';
const DRESS_COOLER = 'dress cooler';

/** Small changes to a plan that make sense from where it is now. A plan that is already Safe cannot be safer. */
export function planAdjustments(plan: OutfitPlan): PlanAdjustment[] {
  const changes: Array<{ label: string; change: Partial<OutfitPlan> | null }> = [
    { label: 'Safer', change: withStep(plan, 'boldness', -1) },
    { label: 'Bolder', change: withStep(plan, 'boldness', 1) },
    { label: 'More casual', change: withStep(plan, 'formality', -1) },
    { label: 'More formal', change: withStep(plan, 'formality', 1) },
    { label: 'Warmer', change: withWish(plan, DRESS_WARMER, DRESS_COOLER) },
    { label: 'Cooler', change: withWish(plan, DRESS_COOLER, DRESS_WARMER) },
  ];
  return changes.flatMap(({ label, change }) => (change ? [{ label, plan: { ...plan, ...change } }] : []));
}

const SCALES = { boldness: BOLDNESS_CHOICES, formality: FORMALITY_CHOICES };

function withStep(plan: OutfitPlan, scale: keyof typeof SCALES, step: 1 | -1): Partial<OutfitPlan> | null {
  const levels = SCALES[scale].map(({ value }) => value);
  const answer = plan[scale];
  const next = levels[(answer ? levels.indexOf(answer) : MIDDLE) + step];
  return next ? { [scale]: next } : null;
}

/** Goes in the user's own wishes, so that they can see it in the form and take it out. */
function withWish({ wishes }: OutfitPlan, wish: string, opposite: string): Partial<OutfitPlan> | null {
  const current = wishes.split(', ').filter(Boolean);
  if (current.includes(wish)) return null;
  return { wishes: [...current.filter(other => other !== opposite), wish].join(', ') };
}
