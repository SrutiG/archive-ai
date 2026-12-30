import React from 'react';
import type { WardrobeItem } from '../App';
import { useWearsShoes } from '../hooks/useWearsShoes';
import { OUTFIT_COMFORT_CHOICES } from '../utils/outfitPlan';
import OpenQuestion from './OpenQuestion';
import PlanQuestion from './PlanQuestion';

const QUESTION = 'How long should it stay comfortable?';
const ANY_COMFORT = 'As long as the plan needs';
const ALL_DAY_HINT = 'All day uses only pieces that you said last all day.';
const FEW_HOURS_HINT = 'A few hours leaves out what only lasts a few minutes.';

/** With fewer, the same outfit would come back over and over. */
const MIN_PIECES_OF_EACH = 3;

const hasEnough = (items: WardrobeItem[], categories: string[]): boolean =>
  categories.every(category => items.filter(item => item.category === category).length >= MIN_PIECES_OF_EACH);

interface OutfitComfortFieldProps {
  comfort?: string;
  onChange: (comfort?: string) => void;
  items: WardrobeItem[];
}

/** Shows once the user has said how comfortable enough of their pieces are, because it could do nothing before that. */
const OutfitComfortField: React.FC<OutfitComfortFieldProps> = ({ comfort, onChange, items }) => {
  const { wearsShoes } = useWearsShoes();
  const categories = wearsShoes ? ['Tops', 'Bottoms', 'Shoes'] : ['Tops', 'Bottoms'];
  if (!hasEnough(items.filter(item => item.comfort), categories)) {
    return null;
  }
  const canLastAllDay = hasEnough(items.filter(item => item.comfort === 'all-day'), categories);

  return (
    <PlanQuestion question={QUESTION} answer={OUTFIT_COMFORT_CHOICES.find(({ value }) => value === comfort)?.label ?? ANY_COMFORT}>
      <OpenQuestion
        name="outfitComfort"
        label={QUESTION}
        hint={canLastAllDay ? `${ALL_DAY_HINT} ${FEW_HOURS_HINT}` : FEW_HOURS_HINT}
        choices={OUTFIT_COMFORT_CHOICES.filter(({ value }) => value !== 'all-day' || canLastAllDay)}
        openChoice={ANY_COMFORT}
        value={comfort}
        onChange={onChange}
      />
    </PlanQuestion>
  );
};

export default OutfitComfortField;
