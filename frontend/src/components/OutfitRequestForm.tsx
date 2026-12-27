import React, { useRef } from 'react';
import './OutfitRequestForm.css';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import type { useOutfitRequest } from '../hooks/useOutfitRequest';
import type { OutfitTries } from '../hooks/useOutfitTries';
import { BOLDNESS_CHOICES, DRESSINESS_CHOICES, meaningOfBoldness } from '../utils/outfitPlan';
import ChoiceChips from './ChoiceChips';
import ItemAutocomplete from './ItemAutocomplete';
import TemperatureSelect from './TemperatureSelect';

/** The server takes 2,000 characters for the whole plan. */
const MAX_ANSWER_LENGTH = 850;

/** Beginnings of a sentence, for the user to finish. */
const OCCASION_STARTERS = [
  { label: 'Dinner date', opening: 'Dinner date at ' },
  { label: 'Day at work', opening: 'A day at work with ' },
  { label: 'Family lunch', opening: 'Lunch with family at ' },
  { label: 'Night out', opening: 'A night out at ' },
  { label: 'Travel day', opening: 'Traveling to ' },
  { label: 'Wedding', opening: 'A wedding at ' },
];

interface OutfitRequestFormProps {
  items: WardrobeItem[];
  request: ReturnType<typeof useOutfitRequest>;
  tries?: OutfitTries;
  onGenerate: () => void;
  apiUrl: string;
}

const OutfitRequestForm: React.FC<OutfitRequestFormProps> = ({ items, request, tries, onGenerate, apiUrl }) => {
  const { plan, changePlan, selectedItems, setSelectedItems, isGenerating, error } = request;

  return (
    <div className="OutfitRequestForm">
      <OccasionField
        occasion={plan.occasion}
        onChange={occasion => changePlan({ occasion })}
        disabled={isGenerating}
      />
      <ChoiceChips
        name="dressiness"
        label="How dressed up?"
        choices={DRESSINESS_CHOICES}
        value={plan.dressiness}
        onChange={dressiness => changePlan({ dressiness })}
        onClear={() => changePlan({ dressiness: undefined })}
        isJoined
        disabled={isGenerating}
      />
      <ChoiceChips
        name="boldness"
        label="How bold?"
        choices={BOLDNESS_CHOICES}
        value={plan.boldness}
        onChange={boldness => changePlan({ boldness })}
        onClear={() => changePlan({ boldness: undefined })}
        hint={meaningOfBoldness(plan.boldness) ?? 'A mix, from easy to daring'}
        isJoined
        disabled={isGenerating}
      />
      <TemperatureSelect plan={plan} onChange={changePlan} disabled={isGenerating} />
      <label className="OutfitRequestForm__rain">
        <input
          type="checkbox"
          checked={plan.mayRain}
          onChange={event => changePlan({ mayRain: event.target.checked })}
          disabled={isGenerating}
        />
        It might rain
      </label>
      <div className="form-group">
        <label htmlFor="selectedItems">Start from pieces you own</label>
        <small>Every outfit will include them. Up to 3.</small>
        <ItemAutocomplete
          id="selectedItems"
          items={items}
          selectedItems={selectedItems}
          onItemsChange={setSelectedItems}
          maxItems={3}
          disabled={isGenerating}
          apiUrl={apiUrl}
        />
      </div>
      <div className="form-group">
        <label htmlFor="wishes">Anything to avoid or include?</label>
        <textarea
          id="wishes"
          value={plan.wishes}
          onChange={event => changePlan({ wishes: event.target.value })}
          placeholder="No suede, and I want to wear a belt"
          rows={2}
          maxLength={MAX_ANSWER_LENGTH}
          disabled={isGenerating}
        />
      </div>
      <GenerateButton items={items} tries={tries} isGenerating={isGenerating} onGenerate={onGenerate} />
      {error && <div className="error-message">{error}</div>}
    </div>
  );
};

interface OccasionFieldProps {
  occasion: string;
  onChange: (occasion: string) => void;
  disabled: boolean;
}

const OccasionField: React.FC<OccasionFieldProps> = ({ occasion, onChange, disabled }) => {
  const textarea = useRef<HTMLTextAreaElement>(null);

  const startWith = (opening: string) => {
    onChange(opening);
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
        rows={3}
        maxLength={MAX_ANSWER_LENGTH}
        aria-describedby="occasionHint"
        disabled={disabled}
      />
      {/* Hidden once there is text, because a starter would replace it */}
      {!occasion && (
        <div className="OutfitRequestForm__starters" role="group" aria-label="Start with">
          {OCCASION_STARTERS.map(({ label, opening }) => (
            <button key={label} type="button" onClick={() => startWith(opening)} disabled={disabled}>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const countCategories = (items: WardrobeItem[]): number => new Set(items.map(item => item.category)).size;

const hasEnoughToCombine = (items: WardrobeItem[]): boolean => countCategories(items) >= 2;

type GenerateButtonProps = Pick<OutfitRequestFormProps, 'items' | 'tries' | 'onGenerate'> & { isGenerating: boolean };

const GenerateButton: React.FC<GenerateButtonProps> = ({ items, tries, isGenerating, onGenerate }) => {
  if (!hasEnoughToCombine(items)) {
    return <TooFewItems items={items} />;
  }
  return (
    <>
      <Button variant="primary" size="large" onClick={onGenerate} disabled={isGenerating || tries?.remaining === 0}>
        {isGenerating ? 'Making outfits...' : 'Make 5 outfits'}
      </Button>
      {tries && <p className="OutfitRequestForm__tries">{describeTries(tries.remaining)}</p>}
    </>
  );
};

function describeTries(remaining: number): string {
  if (remaining === 0) return 'No tries left today. You get more tomorrow.';
  return remaining === 1 ? '1 try left today' : `${remaining} tries left today`;
}

const TooFewItems: React.FC<{ items: WardrobeItem[] }> = ({ items }) => (
  <div className="info-message">
    <p>Need at least 2 different categories to generate outfits.</p>
    <p className="current-stats">
      Current: {items.length} items in {countCategories(items)} categories
    </p>
  </div>
);

export default OutfitRequestForm;
