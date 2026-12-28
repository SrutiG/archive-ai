import React from 'react';
import type { WardrobeItem } from '../App';
import { meaningOf, OUTFIT_COMFORT_CHOICES } from '../utils/outfitPlan';
import ChoiceChips from './ChoiceChips';

/** With fewer, the same outfit would come back over and over. */
const MIN_PIECES_OF_EACH = 3;

const hasEnough = (items: WardrobeItem[]): boolean =>
  ['Tops', 'Bottoms', 'Shoes'].every(category => items.filter(item => item.category === category).length >= MIN_PIECES_OF_EACH);

interface OutfitComfortFieldProps {
  comfort?: string;
  onChange: (comfort?: string) => void;
  items: WardrobeItem[];
}

/** Shows once the user has said how comfortable enough of their pieces are, because it could do nothing before that. */
const OutfitComfortField: React.FC<OutfitComfortFieldProps> = ({ comfort, onChange, items }) => {
  if (!hasEnough(items.filter(item => item.comfort))) {
    return null;
  }
  const canLastAllDay = hasEnough(items.filter(item => item.comfort === 'all-day'));

  return (
    <ChoiceChips
      name="outfitComfort"
      label="How long should it stay comfortable?"
      choices={OUTFIT_COMFORT_CHOICES.filter(({ value }) => value !== 'all-day' || canLastAllDay)}
      value={comfort}
      onChange={onChange}
      onClear={() => onChange(undefined)}
      hint={meaningOf(comfort, OUTFIT_COMFORT_CHOICES) ?? 'As long as the plan needs'}
      isJoined
    />
  );
};

export default OutfitComfortField;
