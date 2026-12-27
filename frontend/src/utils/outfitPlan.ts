import type { TemperatureUnit } from './temperature';

/** What an outfit is for. Every answer is optional. */
export interface OutfitPlan {
  occasion: string;
  dressiness?: string;
  boldness?: string;
  degrees?: number;
  /** Set together with `degrees`. Without either, the unit in the user's profile applies. */
  temperatureUnit?: TemperatureUnit;
  mayRain: boolean;
  /** What to avoid or include. */
  wishes: string;
}

export const EMPTY_PLAN: OutfitPlan = { occasion: '', mayRain: false, wishes: '' };

export const DRESSINESS_CHOICES = ['Relaxed', 'Smart', 'Dressed up'].map(value => ({ value }));

export const BOLDNESS_CHOICES = [
  { value: 'Safe', meaning: 'Easy, familiar combinations' },
  { value: 'Balanced', meaning: 'Familiar, with one unexpected piece' },
  { value: 'Bold', meaning: 'Unusual pairings and statement pieces' },
  { value: 'Surprise', meaning: 'Things you would not have put together yourself' },
];

export const meaningOfBoldness = (boldness?: string): string | undefined =>
  BOLDNESS_CHOICES.find(({ value }) => value === boldness)?.meaning;

/**
 * The plan in words. The AI reads this, and the user sees it with saved outfits and feedback.
 * Undefined if nothing was answered.
 */
export function describePlan(plan: OutfitPlan): string | undefined {
  const { dressiness, boldness, degrees, temperatureUnit, mayRain } = plan;
  const wishes = withoutFinalStop(plan.wishes);
  const answers = [
    withoutFinalStop(plan.occasion),
    dressiness && `Dressiness: ${dressiness.toLowerCase()}`,
    boldness && `Boldness: ${boldness.toLowerCase()} (${meaningOfBoldness(boldness)?.toLowerCase()})`,
    degrees !== undefined && `Temperature: ${degrees}${temperatureUnit}`,
    mayRain && 'It might rain',
    wishes && `Avoid or include: ${wishes}`,
  ];
  return answers.filter(Boolean).join('. ') || undefined;
}

const withoutFinalStop = (text: string): string => text.trim().replace(/\.+$/, '');
