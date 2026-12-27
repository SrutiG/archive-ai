import { precipitationAt, type TemperatureUnit } from './temperature';

/** What an outfit is for. Every answer is optional. */
export interface OutfitPlan {
  occasion: string;
  formality?: string;
  boldness?: string;
  degrees?: number;
  temperatureUnit: TemperatureUnit;
  /** Only counts with a temperature, which decides between rain and snow. */
  mayRainOrSnow: boolean;
  /** What to avoid or include. */
  wishes: string;
}

export const EMPTY_PLAN: OutfitPlan = { occasion: '', temperatureUnit: '°F', mayRainOrSnow: false, wishes: '' };

interface PlanChoice {
  value: string;
  meaning: string;
}

/** Only about the occasion. What is comfortable is asked in the profile, and goes with any of these. */
export const FORMALITY_CHOICES: PlanChoice[] = [
  { value: 'Casual', meaning: 'Everyday clothes, like jeans and a t-shirt' },
  { value: 'Dressy casual', meaning: 'Nicer than every day, like for dinner out' },
  { value: 'Formal', meaning: 'Dressed up, like for a wedding' },
];

export const BOLDNESS_CHOICES: PlanChoice[] = [
  { value: 'Safe', meaning: 'Easy, familiar combinations' },
  { value: 'Balanced', meaning: 'Familiar, with one unexpected piece' },
  { value: 'Bold', meaning: 'Unusual pairings and statement pieces' },
  { value: 'Surprise', meaning: 'Things you would not have put together yourself' },
];

export const meaningOf = (answer: string | undefined, choices: PlanChoice[]): string | undefined =>
  choices.find(({ value }) => value === answer)?.meaning;

const withMeaning = (answer: string, choices: PlanChoice[]): string =>
  `${answer} (${meaningOf(answer, choices)})`.toLowerCase();

/**
 * The plan in words. The AI reads this, and the user sees it with saved outfits and feedback.
 * Undefined if nothing was answered.
 */
export function describePlan(plan: OutfitPlan): string | undefined {
  const { formality, boldness, degrees, temperatureUnit, mayRainOrSnow } = plan;
  const wishes = withoutFinalStop(plan.wishes);
  const answers = [
    withoutFinalStop(plan.occasion),
    formality && `Formality: ${withMeaning(formality, FORMALITY_CHOICES)}`,
    boldness && `Boldness: ${withMeaning(boldness, BOLDNESS_CHOICES)}`,
    degrees !== undefined && `Temperature: ${degrees}${temperatureUnit}`,
    mayRainOrSnow && degrees !== undefined && `It might ${precipitationAt(degrees, temperatureUnit)}`,
    wishes && `Avoid or include: ${wishes}`,
  ];
  return answers.filter(Boolean).join('. ') || undefined;
}

const withoutFinalStop = (text: string): string => text.trim().replace(/\.+$/, '');
