import React, { useState } from 'react';
import ChoiceChips from './ChoiceChips';

const LABEL = 'Which is closest to your shape?';
const SOMETHING_ELSE = 'Something else';

/** These compare instead of naming a type, because names such as "pear" say little and can sting. */
const BODY_SHAPES = [
  'Hips wider than shoulders',
  'Shoulders wider than hips',
  'About even, with a defined waist',
  'About even, fairly straight',
  'Fuller around the middle',
];
const CHOICES = [...BODY_SHAPES, SOMETHING_ELSE].map(value => ({ value }));

interface BodyShapeQuestionProps {
  value?: string;
  onChange: (value: string | undefined) => void;
  disabled: boolean;
}

/** One pick, or the user's own words. */
const BodyShapeQuestion: React.FC<BodyShapeQuestionProps> = ({ value, onChange, disabled }) => {
  const typed = value && !BODY_SHAPES.includes(value) ? value : '';
  const [isTyping, setIsTyping] = useState(typed !== '');

  const pick = (choice: string | undefined) => {
    const isOwnWords = choice === SOMETHING_ELSE;
    setIsTyping(isOwnWords);
    onChange(isOwnWords ? undefined : choice);
  };

  return (
    <div>
      <ChoiceChips
        name="bodyShape"
        label={LABEL}
        hint="Optional. Visualize uses it with your height and weight, and sends them to OpenAI to draw the mannequin."
        choices={CHOICES}
        value={isTyping ? SOMETHING_ELSE : value}
        onChange={pick}
        onClear={() => pick(undefined)}
        disabled={disabled}
      />
      {isTyping && (
        <input
          type="text"
          className="ChoiceChips__other"
          aria-label={`${LABEL} ${SOMETHING_ELSE}`}
          placeholder="Such as long legs and a short waist"
          value={typed}
          onChange={event => onChange(event.target.value || undefined)}
          maxLength={200}
          disabled={disabled}
        />
      )}
    </div>
  );
};

export default BodyShapeQuestion;
