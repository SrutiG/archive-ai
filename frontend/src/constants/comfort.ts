/** The same values as COMFORTS and WEARABLE_WHENS in `backend/src/domain/attributeOptions.ts`. */
export const COMFORT_CHOICES = [
  { value: 'all-day', label: 'All day' },
  { value: 'few-hours', label: 'A few hours' },
  { value: 'few-minutes', label: 'A few minutes' },
];

export const WEARABLE_WHEN_CHOICES = [
  { value: 'layer-under', label: 'With a layer under it', summary: 'OK with a layer under it' },
  { value: 'special-occasion', label: 'For something special', summary: 'OK for something special' },
  { value: 'asked-for', label: 'Only if I ask', summary: 'Only if I ask' },
];

/** Saved in these words, because the user can add their own. */
export const DISCOMFORT_CHOICES = [
  'Itchy', 'Digs in', 'Closed in', 'Hard to move in', 'Seams or tags', 'Heavy', 'Clingy', 'Needs constant fixing', 'Too hot',
].map(value => ({ value }));
