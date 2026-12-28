import type { ItemFormValues } from './itemForm';

/** What changes on an item when the user says how long it is comfortable. The reasons only fit "a few minutes". */
export const answerComfort = (comfort: string): Partial<ItemFormValues> =>
  comfort === 'few-minutes' ? { comfort } : { comfort, discomforts: [], wearableWhen: '' };
