import { precipitationAt, type TemperatureUnit } from './temperature';

/** What an outfit is for. Every answer is optional. */
export interface OutfitPlan {
  /** How long it should stay comfortable, as a value of OUTFIT_COMFORT_CHOICES. */
  comfort?: string;
  noHairOrMakeup: boolean;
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

export const EMPTY_PLAN: OutfitPlan = {
  noHairOrMakeup: false,
  occasion: '',
  temperatureUnit: '°F',
  mayRainOrSnow: false,
  wishes: '',
};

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

/** The first two are the same values as an item's comfort. */
export const OUTFIT_COMFORT_CHOICES = [
  { value: 'all-day', label: 'All day', meaning: 'Only clothes and shoes that you said last all day', request: 'Stays comfortable: all day' },
  { value: 'few-hours', label: 'A few hours', meaning: 'Leaves out what only lasts a few minutes', request: 'Stays comfortable: a few hours' },
  { value: 'any', label: "Doesn't matter", meaning: 'Anything goes', request: "Comfort doesn't matter" },
];

/** The stylist's instructions on the server use the same words. */
export const NO_HAIR_OR_MAKEUP = 'No time for hair or makeup';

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
 * The plan in words. The AI reads this, and it is kept with saved outfits and feedback.
 * Undefined if nothing was answered.
 */
export function describePlan(plan: OutfitPlan): string | undefined {
  const { formality, boldness, degrees, temperatureUnit, mayRainOrSnow } = plan;
  const wishes = withoutFinalStop(plan.wishes);
  const answers = [
    withoutFinalStop(plan.occasion),
    OUTFIT_COMFORT_CHOICES.find(({ value }) => value === plan.comfort)?.request,
    plan.noHairOrMakeup && NO_HAIR_OR_MAKEUP,
    formality && `Formality: ${withMeaning(formality, FORMALITY_CHOICES)}`,
    boldness && `Boldness: ${withMeaning(boldness, BOLDNESS_CHOICES)}`,
    degrees !== undefined && `Temperature: ${degrees}${temperatureUnit}`,
    mayRainOrSnow && degrees !== undefined && `It might ${precipitationAt(degrees, temperatureUnit)}`,
    wishes && `Avoid or include: ${wishes}`,
  ];
  return answers.filter(Boolean).join('. ') || undefined;
}

/** A described plan as the user sees it, without the explanations that are there for the AI. */
export function shortenPlan(description: string): string {
  const explained = [
    ...FORMALITY_CHOICES.map(({ value }) => ({ value, long: `Formality: ${withMeaning(value, FORMALITY_CHOICES)}` })),
    ...BOLDNESS_CHOICES.map(({ value }) => ({ value, long: `Boldness: ${withMeaning(value, BOLDNESS_CHOICES)}` })),
  ];
  return explained
    .reduce((shorter, { value, long }) => shorter.replace(long, value), description)
    .replace(/Temperature: (?=-?\d)/, '');
}

/** The formality that a described plan asks for, if any. */
export const findFormality = (description = ''): string | undefined =>
  FORMALITY_CHOICES.find(({ value }) => description.includes(`Formality: ${withMeaning(value, FORMALITY_CHOICES)}`))?.value;

const withoutFinalStop = (text: string): string => text.trim().replace(/\.+$/, '');
