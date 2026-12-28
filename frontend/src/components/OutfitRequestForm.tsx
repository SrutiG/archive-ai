import React, { useRef } from 'react';
import './OutfitRequestForm.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { useOutfitRequest } from '../hooks/useOutfitRequest';
import type { OutfitTries } from '../hooks/useOutfitTries';
import { MAX_ANSWER_LENGTH, NO_HAIR_OR_MAKEUP } from '../utils/outfitPlan';
import OutfitComfortField from './OutfitComfortField';
import PhraseButtons from './PhraseButtons';
import PlanQuestions from './PlanQuestions';

/** Each begins a sentence, for the user to finish. */
const OCCASION_STARTERS: Record<string, string> = {
  'Dinner date': 'Dinner date at ',
  'Day at work': 'A day at work with ',
  'Family lunch': 'Lunch with family at ',
  'Night out': 'A night out at ',
  'Travel day': 'Traveling to ',
  Wedding: 'A wedding at ',
};

interface OutfitRequestFormProps {
  items: WardrobeItem[];
  request: ReturnType<typeof useOutfitRequest>;
  tries?: OutfitTries;
  onGenerate: () => void;
  apiUrl: string;
  /** Shown below the questions about comfort. */
  children?: React.ReactNode;
}

const OutfitRequestForm: React.FC<OutfitRequestFormProps> = ({ items, request, tries, onGenerate, apiUrl, children }) => {
  const { plan, changePlan, selectedItems, setSelectedItems, isGenerating, error } = request;

  return (
    <div className="OutfitRequestForm">
      <OccasionField
        occasion={plan.occasion}
        onChange={occasion => changePlan({ occasion })}
      />
      <OutfitComfortField comfort={plan.comfort} onChange={comfort => changePlan({ comfort })} items={items} />
      <label className="OutfitRequestForm__checkbox">
        <input
          type="checkbox"
          checked={plan.noHairOrMakeup}
          onChange={event => changePlan({ noHairOrMakeup: event.target.checked })}
        />
        {NO_HAIR_OR_MAKEUP}
      </label>
      {children}
      <PlanQuestions
        plan={plan}
        changePlan={changePlan}
        selectedItems={selectedItems}
        setSelectedItems={setSelectedItems}
        items={items}
        apiUrl={apiUrl}
      />
      <div className="OutfitRequestForm__make">
        {error && <Message tone="error">{error}</Message>}
        <GenerateButton tries={tries} isGenerating={isGenerating} onGenerate={onGenerate} />
      </div>
    </div>
  );
};

interface OccasionFieldProps {
  occasion: string;
  onChange: (occasion: string) => void;
}

const OccasionField: React.FC<OccasionFieldProps> = ({ occasion, onChange }) => {
  const textarea = useRef<HTMLTextAreaElement>(null);

  const startWith = (starter: string) => {
    onChange(OCCASION_STARTERS[starter]);
    textarea.current?.focus();
  };

  return (
    <div className="form-group">
      <label htmlFor="occasion">What&apos;s it for?</label>
      <small id="occasionHint">Say who you&apos;ll see, where, and what you&apos;ll be doing.</small>
      <textarea
        id="occasion"
        ref={textarea}
        value={occasion}
        onChange={event => onChange(event.target.value)}
        placeholder="Dinner with friends at a small Italian place, then a walk"
        rows={2}
        maxLength={MAX_ANSWER_LENGTH}
        aria-describedby="occasionHint"
      />
      {/* Hidden once there is text, because a starter would replace it */}
      {!occasion && (
        <PhraseButtons label="Start with" phrases={Object.keys(OCCASION_STARTERS)} onPick={startWith} />
      )}
    </div>
  );
};

type GenerateButtonProps = Pick<OutfitRequestFormProps, 'tries' | 'onGenerate'> & { isGenerating: boolean };

const GenerateButton: React.FC<GenerateButtonProps> = ({ tries, isGenerating, onGenerate }) => {
  return (
    <>
      <Button variant="primary" size="large" onClick={onGenerate} disabled={isGenerating || tries?.remaining === 0}>
        {isGenerating ? 'Making outfits...' : 'Make 5 outfits'}
      </Button>
      <p className="OutfitRequestForm__tries" role="status">
        {isGenerating ? 'This takes about 10 seconds.' : tries && describeTries(tries.remaining)}
      </p>
    </>
  );
};

function describeTries(remaining: number): string {
  if (remaining === 0) return 'No tries left today. You get more tomorrow.';
  return remaining === 1 ? '1 try left today' : `${remaining} tries left today`;
}

export default OutfitRequestForm;
