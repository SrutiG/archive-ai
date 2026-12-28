import type { WardrobeItem } from '../App';

/** The kinds that decide whether an outfit is comfortable. A bag or a ring that nobody was asked about does not. */
const ALWAYS_COUNTS = ['Tops', 'Bottoms', 'Dresses', 'Activewear', 'Shoes'];

/** How long an outfit stays comfortable and which pieces decide that. Undefined when too little is known. */
export function describeOutfitComfort(items: WardrobeItem[]): string | undefined {
  const lasting = (comfort: WardrobeItem['comfort']) =>
    // With a layer under it, such a piece may be fine
    items.filter(item => item.comfort === comfort && item.wearableWhen !== 'layer-under').map(({ title }) => title);

  const [minutes, hours] = [lasting('few-minutes'), lasting('few-hours')];
  if (minutes.length > 0) return `Comfortable for a few minutes, because of the ${minutes.join(' and the ')}`;
  if (hours.length > 0) return `Comfortable for a few hours, because of the ${hours.join(' and the ')}`;

  const isAllDay = items.every(({ category, comfort }) => comfort === 'all-day' || (!comfort && !ALWAYS_COUNTS.includes(category)));
  return isAllDay ? 'Comfortable all day' : undefined;
}
