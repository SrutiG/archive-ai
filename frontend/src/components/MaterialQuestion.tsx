import React, { useState } from 'react';
import type { WardrobeFabricOption, WardrobeItem } from '../App';
import { getMaterialGroups } from '../constants/materials';
import { Button } from '../design-system';
import MaterialPicker from './MaterialPicker';

/** Where the option's own name does not fit after "made of". */
const SPOKEN: Record<string, string> = {
  synthetic: 'synthetic material',
  cord: 'cord or rope',
  gemstone: 'gems',
  diamond: 'diamonds',
  crystal: 'crystals',
  pearl: 'pearls',
};

const inWords = (fabrics: string[]) =>
  fabrics
    .map(fabric => SPOKEN[fabric] ?? fabric.replace('-', ' '))
    .join(', ')
    .replace(/, ([^,]+)$/, ' and $1');

interface MaterialQuestionProps {
  item: WardrobeItem;
  onAnswer: (change: Partial<WardrobeItem>) => void;
  disabled: boolean;
}

/** Asks the user to confirm a guess, because few people know what a thing is made of without its label. */
const MaterialQuestion: React.FC<MaterialQuestionProps> = ({ item, onAnswer, disabled }) => {
  const { title, likelyFabrics = [] } = item;
  const [isChanging, setIsChanging] = useState(false);
  const [fabrics, setFabrics] = useState<string[]>(likelyFabrics);
  const save = () => onAnswer({ fabrics: fabrics as WardrobeFabricOption[] });

  if (isChanging) {
    return (
      <>
        <div className="missing-fields-quiz-question">What is {title} made of?</div>
        <div className="missing-fields-quiz-description">
          {getMaterialGroups(item) ? 'Tap everything you can see.' : 'Add more than one for a blend.'}
        </div>
        <MaterialPicker kind={item} materials={fabrics} onChange={setFabrics} />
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
