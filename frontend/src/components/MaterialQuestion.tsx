import React, { useState } from 'react';
import type { WardrobeFabricOption, WardrobeItem } from '../App';
import { FABRIC_OPTIONS } from '../constants/wardrobeAttributes';
import { Button } from '../design-system';
import { MultiSelectAutocomplete } from './AttributeAutocomplete';

const inWords = (fabrics: string[]) =>
  fabrics
    .map(fabric => (fabric === 'synthetic' ? 'synthetic fibers' : fabric))
    .join(', ')
    .replace(/, ([^,]+)$/, ' and $1');

interface MaterialQuestionProps {
  title: string;
  likelyFabrics: WardrobeFabricOption[];
  onAnswer: (change: Partial<WardrobeItem>) => void;
  disabled: boolean;
}

/** Asks the user to confirm a guess, because few people know what a thing is made of without its label. */
const MaterialQuestion: React.FC<MaterialQuestionProps> = ({ title, likelyFabrics, onAnswer, disabled }) => {
  const [isChanging, setIsChanging] = useState(false);
  const [fabrics, setFabrics] = useState<string[]>(likelyFabrics);
  const save = () => onAnswer({ fabrics: fabrics as WardrobeFabricOption[] });

  if (isChanging) {
    return (
      <>
        <div className="missing-fields-quiz-question">What is {title} made of?</div>
        <div className="missing-fields-quiz-description">Add more than one for a blend.</div>
        <MultiSelectAutocomplete label="Materials" options={FABRIC_OPTIONS} values={fabrics} onChange={setFabrics} />
        <Button onClick={save} disabled={disabled || fabrics.length === 0}>Save</Button>
      </>
    );
  }

  return (
    <>
      <div className="missing-fields-quiz-question">
        {title} is probably made of {inWords(likelyFabrics)}. Is that right?
      </div>
      <div className="missing-fields-quiz-options">
        <button className="quiz-option-button" onClick={save} disabled={disabled}>Yes</button>
        <button className="quiz-option-button" onClick={() => setIsChanging(true)} disabled={disabled}>Change it</button>
      </div>
    </>
  );
};

export default MaterialQuestion;
