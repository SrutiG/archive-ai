import { describeHair, type UserProfile } from './userProfile';

const LITTLE_TIME = 'As little as possible';

const TIME_MEANINGS: Record<string, string> = {
  [LITTLE_TIME]: 'as little as possible, so a minute or two with their hands and one tie or clip',
  'Up to 10 minutes': 'up to 10 minutes',
  'I like styling it': 'they like styling it, so a tip may take longer',
};

/** What a hair tip is based on. */
export interface HairDetails {
  /** A line each. */
  description: string[];
  /** One of the profile's choices. */
  length?: string;
  hasLittleTime: boolean;
}

/** Undefined when the profile does not say enough to give a tip. */
export function findHairDetails(profile: UserProfile): HairDetails | undefined {
  const { hairTexture, hairLength, hairTime, hairNotes = [] } = profile;
  // The color alone does not say what the hair can do
  if (!hairTexture && !hairLength && !hairTime && hairNotes.length === 0) return undefined;
  const description = [
    describeHair(profile),
    hairTime && TIME_MEANINGS[hairTime] && `Time they want to spend on it: ${TIME_MEANINGS[hairTime]}`,
    hairNotes.length > 0 && `What they say about it: ${hairNotes.join(', ')}`,
  ];
  return { description: description.filter((line): line is string => Boolean(line)), length: hairLength, hasLittleTime: hairTime === LITTLE_TIME };
}
