import React, { useState } from 'react';
import BodyShapeDrawing, { type FormWidths } from './BodyShapeDrawing';
import './ChoiceChips.css';
import './BodyShapeQuestion.css';

const QUESTION = 'Which is closest to your shape?';
const SOMETHING_ELSE = 'Something else';

interface BodyShape {
  name: string;
  /** This is what is saved, because it tells the AI that draws the mannequin more than the name does. */
  description: string;
  widths: FormWidths;
}

const BODY_SHAPES: BodyShape[] = [
  {
    name: 'Hourglass',
    description: 'Shoulders and hips about even, with a defined waist',
    widths: { shoulders: 25, bust: 25, waist: 15, hips: 26 },
  },
  {
    name: 'Pear',
    description: 'Hips wider than shoulders',
    widths: { shoulders: 20, bust: 20, waist: 17, hips: 28 },
  },
  {
    name: 'Apple',
    description: 'Fuller around the middle',
    widths: { shoulders: 23, bust: 28, waist: 31, hips: 29 },
  },
  {
    name: 'Rectangle',
    description: 'Shoulders, waist and hips about even',
    widths: { shoulders: 23, bust: 23, waist: 21, hips: 23 },
  },
  {
    name: 'Inverted triangle',
    description: 'Shoulders wider than hips',
    widths: { shoulders: 32, bust: 29, waist: 20, hips: 20 },
  },
];

interface BodyShapeQuestionProps {
  value?: string;
  onChange: (value: string | undefined) => void;
}

/** One pick from drawings, or the user's own words. */
const BodyShapeQuestion: React.FC<BodyShapeQuestionProps> = ({ value, onChange }) => {
  const isListed = BODY_SHAPES.some(({ description }) => description === value);
  const typed = value && !isListed ? value : '';
  const [isTyping, setIsTyping] = useState(typed !== '');

  const pick = (description: string | undefined) => {
    setIsTyping(false);
    onChange(description);
  };
  const describeIt = () => {
    setIsTyping(true);
    onChange(undefined);
  };

  return (
    <fieldset className="ChoiceChips BodyShapeQuestion">
      <legend className="ds-label">{QUESTION}</legend>
      {(value || isTyping) && (
        <button type="button" className="ChoiceChips__clear" onClick={() => pick(undefined)} aria-label="Clear body shape">
            Clear
        </button>
      )}
      <small>
        Optional. Visualize uses it with your height and weight, and sends them to OpenAI to draw the mannequin.
      </small>
      <div className="ChoiceChips__options">
        {BODY_SHAPES.map(({ name, description, widths }) => (
          <label key={name}>
            <input type="radio" name="bodyShape" checked={value === description} onChange={() => pick(description)} />
            <BodyShapeDrawing widths={widths} />
            {name} <small>{description}</small>
          </label>
        ))}
        <label className="BodyShapeQuestion__ownWords">
          <input type="radio" name="bodyShape" checked={isTyping} onChange={describeIt} />
          {SOMETHING_ELSE} <small>Describe it yourself</small>
        </label>
      </div>
      {isTyping && (
        <input
          type="text"
          className="ChoiceChips__other"
          aria-label={`${QUESTION} ${SOMETHING_ELSE}`}
          placeholder="Such as long legs and a short waist"
          value={typed}
          onChange={event => onChange(event.target.value || undefined)}
          maxLength={200}
        />
      )}
    </fieldset>
  );
};

export default BodyShapeQuestion;
