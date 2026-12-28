import React, { useState } from 'react';
import BodyShapeDrawing, { type FigureWidths } from './BodyShapeDrawing';
import './ChoiceChips.css';
import './BodyShapeQuestion.css';

const QUESTION = 'Which is closest to your shape?';
const SOMETHING_ELSE = 'Something else';

interface BodyShape {
  name: string;
  /** This is what is saved, because it tells the AI that draws the mannequin more than the name does. */
  description: string;
  widths: FigureWidths;
}

const BODY_SHAPES: BodyShape[] = [
  {
    name: 'Hourglass',
    description: 'Shoulders and hips about even, with a defined waist',
    widths: { shoulders: 14.5, waist: 8.5, hips: 14.5 },
  },
  {
    name: 'Pear',
    description: 'Hips wider than shoulders',
    widths: { shoulders: 11, waist: 9.5, hips: 16.5 },
  },
  {
    name: 'Apple',
    description: 'Fuller around the middle',
    widths: { shoulders: 13, waist: 16.5, hips: 14.5 },
  },
  {
    name: 'Rectangle',
    description: 'Shoulders, waist and hips about even',
    widths: { shoulders: 12.5, waist: 11.5, hips: 12.5 },
  },
  {
    name: 'Inverted triangle',
    description: 'Shoulders wider than hips',
    widths: { shoulders: 17, waist: 11, hips: 11 },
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
      <legend>{QUESTION}</legend>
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
        {(value || isTyping) && (
          <button type="button" onClick={() => pick(undefined)} aria-label="Clear body shape">
            Clear
          </button>
        )}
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
