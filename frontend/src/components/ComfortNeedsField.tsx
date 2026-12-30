import React from 'react';
import './ComfortNeedsField.css';
import { COMFORT_NEEDS } from '../utils/styleChoices';
import MultiChoiceChips from './MultiChoiceChips';

interface ComfortNeedsFieldProps {
  /** May hold one value that is not a choice: what the user typed. */
  needs: string[];
  onChange: (needs: string[]) => void;
}

const ALL_CHOICES = COMFORT_NEEDS.flatMap(({ choices }) => choices.map(({ value }) => value));

/** What makes clothes comfortable, in groups because there are too many choices to scan as one list. */
const ComfortNeedsField: React.FC<ComfortNeedsFieldProps> = ({ needs, onChange }) => {
  const picked = needs.filter(need => ALL_CHOICES.includes(need));
  const typed = needs.find(need => !ALL_CHOICES.includes(need)) ?? '';

  const save = (nextPicked: string[], nextTyped: string) => onChange(nextTyped ? [...nextPicked, nextTyped] : nextPicked);

  return (
    <fieldset className="ChoiceChips ComfortNeedsField">
      <legend className="ds-label">What makes clothes comfortable for you?</legend>
      <small>Pick any. Outfits will lean this way.</small>
      {COMFORT_NEEDS.map(({ group, choices }) => {
        const isInGroup = (need: string) => choices.some(({ value }) => value === need);
        return (
          <MultiChoiceChips
            key={group}
            label={group}
            choices={choices}
            values={picked.filter(isInGroup)}
            onChange={groupNeeds => save([...picked.filter(need => !isInGroup(need)), ...groupNeeds], typed)}
          />
        );
      })}
      <label htmlFor="otherComfortNeed">Anything else</label>
      <input
        id="otherComfortNeed"
        type="text"
        className="ChoiceChips__other"
        placeholder="In your own words"
        value={typed}
        onChange={event => save(picked, event.target.value)}
        maxLength={200}
      />
    </fieldset>
  );
};

export default ComfortNeedsField;
