import type { WardrobeItem } from './wardrobeItem';

/** How long an outfit should stay comfortable. "any" means that it does not matter. */
export const OUTFIT_COMFORTS = ['all-day', 'few-hours', 'any'] as const;

/** These come off or are hardly felt, so one that nobody was asked about can stay in a comfortable outfit. */
const COMFORTABLE_UNLESS_SAID = ['Outerwear', 'Accessories', 'Bags', 'Jewelry'];

/** Whether an item stays comfortable for as long as the outfit should. */
export const staysComfortable = ({ category, comfort }: WardrobeItem, needed: 'all-day' | 'few-hours'): boolean =>
  needed === 'few-hours'
    ? comfort !== 'few-minutes'
    : comfort === 'all-day' || (!comfort && COMFORTABLE_UNLESS_SAID.includes(category));

/** The item without what would keep it out of an outfit for comfort. What the person asked for on purpose stays. */
export const ignoreComfort = (item: WardrobeItem): WardrobeItem => ({
  ...item,
  comfort: undefined,
  discomforts: undefined,
  wearableWhen: item.wearableWhen === 'special-occasion' ? undefined : item.wearableWhen,
});
