import React, { useRef } from 'react';
import './OutfitRequestForm.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { useOutfitRequest } from '../hooks/useOutfitRequest';
import type { OutfitTries } from '../hooks/useOutfitTries';
import { BOLDNESS_CHOICES, FORMALITY_CHOICES, meaningOf, NO_HAIR_OR_MAKEUP } from '../utils/outfitPlan';
import { precipitationAt } from '../utils/temperature';
import ChoiceChips from './ChoiceChips';
import ItemAutocomplete from './ItemAutocomplete';
import OutfitComfortField from './OutfitComfortField';
import PhraseButtons from './PhraseButtons';
import TemperatureSelect from './TemperatureSelect';

/** The server takes 2,000 characters for the whole plan. */
const MAX_ANSWER_LENGTH = 850;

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
}

const OutfitRequestForm: React.FC<OutfitRequestFormProps> = ({ items, request, tries, onGenerate, apiUrl }) => {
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
      <ChoiceChips
        name="formality"
        label="How formal?"
        choices={FORMALITY_CHOICES}
        value={plan.formality}
        onChange={formality => changePlan({ formality })}
        onClear={() => changePlan({ formality: undefined })}
        hint={meaningOf(plan.formality, FORMALITY_CHOICES) ?? 'Whatever suits the plan'}
        isJoined
      />
      <ChoiceChips
        name="boldness"
        label="How bold?"
        choices={BOLDNESS_CHOICES}
        value={plan.boldness}
        onChange={boldness => changePlan({ boldness })}
        onClear={() => changePlan({ boldness: undefined })}
        hint={meaningOf(plan.boldness, BOLDNESS_CHOICES) ?? 'A mix, from easy to daring'}
        isJoined
      />
      <TemperatureSelect plan={plan} onChange={changePlan} />
      {plan.degrees !== undefined && (
        <label className="OutfitRequestForm__checkbox">
          <input
            type="checkbox"
            checked={plan.mayRainOrSnow}
            onChange={event => changePlan({ mayRainOrSnow: event.target.checked })}
          />
          It might {precipitationAt(plan.degrees, plan.temperatureUnit)}
        </label>
      )}
      <div className="form-group">
        <label htmlFor="selectedItems">Start from pieces you own</label>
        <small>Every outfit will include them. Up to 3.</small>
        <ItemAutocomplete
          id="selectedItems"
          items={items}
          selectedItems={selectedItems}
          onItemsChange={setSelectedItems}
          maxItems={3}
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
        />
      </div>
      <GenerateButton items={items} tries={tries} isGenerating={isGenerating} onGenerate={onGenerate} />
      {error && <Message tone="error">{error}</Message>}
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
        rows={3}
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
