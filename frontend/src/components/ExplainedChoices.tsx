import React from 'react';
import './ExplainedChoices.css';
import type { PlanChoice } from '../utils/outfitPlan';
import ChoiceChips from './ChoiceChips';

interface ExplainedChoicesProps extends Omit<React.ComponentProps<typeof ChoiceChips>, 'choices' | 'isJoined'> {
  choices: PlanChoice[];
  /** What leaving the question open means. It becomes the first choice, with an empty value. */
  openChoice?: string;
}

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** A pick from names that say too little alone, such as Balanced. Each has its meaning beside it, on its own line. */
const ExplainedChoices: React.FC<ExplainedChoicesProps> = ({ choices, openChoice, value, ...props }) => {
  const explained = choices.map(({ value: name, label = name, meaning }) => ({ value: name, label: `${label}: ${lowerFirst(meaning)}` }));
  return (
    <div className="ExplainedChoices">
      <ChoiceChips
        {...props}
        choices={openChoice ? [{ value: '', label: openChoice }, ...explained] : explained}
        value={openChoice ? value ?? '' : value}
      />
    </div>
  );
};

export default ExplainedChoices;
