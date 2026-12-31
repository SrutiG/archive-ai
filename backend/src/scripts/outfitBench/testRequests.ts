import type { OutfitRequest } from '../../services/outfitGeneration';
import type { WardrobeSubCategory } from '../../wardrobeSubcategories';

export type Boldness = 'safe' | 'balanced' | 'bold' | 'surprise';

/** What the outfits for a request have to live up to. Whatever is missing is not checked. */
export interface Expectations {
  fahrenheit?: number;
  boldness?: Boldness;
  comfort?: 'all-day' | 'few-hours';
  mayRain?: boolean;
}

interface TestRequest extends Expectations {
  occasion: string;
  formality?: string;
  celsius?: number;
  /** Every outfit must include the first piece of this kind. */
  include?: WardrobeSubCategory;
}

/**
 * Made up, because this repository is public. Each has a reason to be here: a kind of weather, plan or wish that
 * outfits got wrong before. Add one when a new kind of failure turns up.
 */
export const TEST_REQUESTS: TestRequest[] = [
  { occasion: 'Waiting for the bus and a day at the office', fahrenheit: -5, boldness: 'balanced', comfort: 'all-day' },
  { occasion: 'Walking around a winter market', fahrenheit: 20, boldness: 'surprise', comfort: 'all-day' },
  { occasion: 'House party', fahrenheit: 30, boldness: 'bold', comfort: 'few-hours' },
  { occasion: 'Running errands', fahrenheit: 38, boldness: 'safe', comfort: 'all-day' },
  { occasion: 'Working from a cafe', fahrenheit: 45, boldness: 'bold', comfort: 'all-day' },
  { occasion: 'Museum and lunch in the city', fahrenheit: 45, boldness: 'surprise', comfort: 'all-day', mayRain: true },
  { occasion: 'Client meeting', formality: 'formal (dressed up, like for a wedding)', fahrenheit: 50, boldness: 'safe', comfort: 'few-hours' },
  { occasion: 'Sightseeing on foot', celsius: 12, fahrenheit: 53.6, boldness: 'balanced', comfort: 'all-day', mayRain: true },
  { occasion: 'Dinner with friends', formality: 'dressy casual (nicer than every day, like for dinner out)', fahrenheit: 58, boldness: 'surprise', comfort: 'few-hours' },
  { occasion: 'Concert', fahrenheit: 62, boldness: 'bold', comfort: 'few-hours', include: 'Skirt' },
  { occasion: 'Lunch with relatives', formality: 'dressy casual (nicer than every day, like for dinner out)', fahrenheit: 70, boldness: 'balanced', comfort: 'few-hours' },
  { occasion: 'Dinner with friends', fahrenheit: 65, boldness: 'surprise' },
  { occasion: 'Going dancing', fahrenheit: 72, boldness: 'surprise', comfort: 'few-hours' },
  { occasion: 'Picnic in the park', fahrenheit: 78, boldness: 'bold', comfort: 'all-day' },
  { occasion: 'Street fair', fahrenheit: 88, boldness: 'safe', comfort: 'all-day' },
  { occasion: 'Outdoor market', fahrenheit: 110, boldness: 'surprise' },
  { occasion: 'Dinner on a terrace', formality: 'dressy casual (nicer than every day, like for dinner out)', celsius: 35, fahrenheit: 95, boldness: 'balanced', comfort: 'few-hours' },
  { occasion: 'Gallery opening', boldness: 'bold', comfort: 'few-hours', include: 'Button-Ups' },
  { occasion: 'Something I have never worn before' },
];

const BOLDNESS_WORDS: Record<Boldness, string> = {
  safe: 'safe (easy, familiar combinations)',
  balanced: 'balanced (familiar, with one unexpected piece)',
  bold: 'bold (unusual pairings and statement pieces)',
  surprise: 'surprise (things you would not have put together yourself)',
};
const COMFORT_WORDS = { 'all-day': 'all day', 'few-hours': 'a few hours' };

/** In the words of the outfit form, which come from `describePlan` in the frontend. */
export function describeTestRequest({ occasion, formality, boldness, comfort, fahrenheit, celsius, mayRain }: TestRequest): string {
  const temperature = celsius === undefined ? `${fahrenheit}°F` : `${celsius}°C`;
  return [
    occasion,
    comfort && `Stays comfortable: ${COMFORT_WORDS[comfort]}`,
    formality && `Formality: ${formality}`,
    boldness && `Boldness: ${BOLDNESS_WORDS[boldness]}`,
    fahrenheit !== undefined && `Temperature: ${temperature}`,
    mayRain && 'It might rain',
  ].filter(Boolean).join('. ');
}

/** As the outfit form sends it. */
export const toOutfitRequest = (request: TestRequest, selectedItemIds: string[]): OutfitRequest => ({
  prompt: describeTestRequest(request),
  comfort: request.comfort,
  selectedItemIds,
});
