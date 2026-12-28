import React from 'react';
import type { WardrobeItem } from '../App';
import { BOLDNESS_CHOICES, describeWeather, FORMALITY_CHOICES, MAX_ANSWER_LENGTH, meaningOf, type OutfitPlan } from '../utils/outfitPlan';
import { precipitationAt } from '../utils/temperature';
import ChoiceChips from './ChoiceChips';
import ExplainedChoices from './ExplainedChoices';
import ItemAutocomplete from './ItemAutocomplete';
import OutfitComfortField from './OutfitComfortField';
import PlanQuestion from './PlanQuestion';
import TemperatureSelect from './TemperatureSelect';

const HAIR_QUESTION = 'Time for hair or makeup?';
const WITH_HAIR_OR_MAKEUP = 'Yes, if the outfit needs it';
const WITHOUT_HAIR_OR_MAKEUP = 'No, it should work without';
const ANY_FORMALITY = 'Whatever suits the plan';
const ANY_BOLDNESS = 'A mix, from easy to daring';

interface PlanQuestionsProps {
  plan: OutfitPlan;
  changePlan: (changes: Partial<OutfitPlan>) => void;
  selectedItems: WardrobeItem[];
  setSelectedItems: (items: WardrobeItem[]) => void;
  items: WardrobeItem[];
  apiUrl: string;
}

/** The questions that many plans need no answer to, each closed to one line that says what happens now. */
const PlanQuestions: React.FC<PlanQuestionsProps> = ({ plan, changePlan, selectedItems, setSelectedItems, items, apiUrl }) => (
  <div className="PlanQuestions">
    <OutfitComfortField comfort={plan.comfort} onChange={comfort => changePlan({ comfort })} items={items} />
    <PlanQuestion question={HAIR_QUESTION} answer={plan.noHairOrMakeup ? WITHOUT_HAIR_OR_MAKEUP : WITH_HAIR_OR_MAKEUP}>
      <div className="ExplainedChoices">
        <ChoiceChips
          name="hairOrMakeup"
          label={HAIR_QUESTION}
          choices={[{ value: WITH_HAIR_OR_MAKEUP }, { value: WITHOUT_HAIR_OR_MAKEUP }]}
          value={plan.noHairOrMakeup ? WITHOUT_HAIR_OR_MAKEUP : WITH_HAIR_OR_MAKEUP}
          onChange={answer => changePlan({ noHairOrMakeup: answer === WITHOUT_HAIR_OR_MAKEUP })}
        />
      </div>
    </PlanQuestion>
    <PlanQuestion question="What's the weather?" answer={describeWeather(plan) ?? 'Any temperature'}>
      <TemperatureSelect plan={plan} onChange={changes => changePlan({ ...changes, homeCity: undefined })} />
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
    </PlanQuestion>
    <PlanQuestion question="How formal?" answer={plan.formality ?? ANY_FORMALITY}>
      <ExplainedChoices
        name="formality"
        label="How formal?"
        choices={FORMALITY_CHOICES}
        openChoice={ANY_FORMALITY}
        value={plan.formality}
        onChange={formality => changePlan({ formality: formality || undefined })}
      />
    </PlanQuestion>
    <PlanQuestion question="How bold?" answer={meaningOf(plan.boldness, BOLDNESS_CHOICES) ?? ANY_BOLDNESS}>
      <ExplainedChoices
        name="boldness"
        label="How bold?"
        choices={BOLDNESS_CHOICES}
        openChoice={ANY_BOLDNESS}
        value={plan.boldness}
        onChange={boldness => changePlan({ boldness: boldness || undefined })}
      />
    </PlanQuestion>
    <PlanQuestion
      question="Want to wear a certain piece?"
      answer={selectedItems.map(({ title }) => title).join(', ') || 'No, any of your clothes'}
    >
      <div className="form-group">
        <label htmlFor="selectedItems" className="PlanQuestion__label">Want to wear a certain piece?</label>
        <small>Every outfit will include what you pick. Up to 3.</small>
        <ItemAutocomplete
          id="selectedItems"
          items={items}
          selectedItems={selectedItems}
          onItemsChange={setSelectedItems}
          maxItems={3}
          apiUrl={apiUrl}
        />
      </div>
    </PlanQuestion>
    <PlanQuestion question="Anything to avoid or include?" answer={plan.wishes.trim() || 'No'}>
      <textarea
        aria-label="Anything to avoid or include?"
        value={plan.wishes}
        onChange={event => changePlan({ wishes: event.target.value })}
        placeholder="No suede, and I want to wear a belt"
        rows={2}
        maxLength={MAX_ANSWER_LENGTH}
      />
    </PlanQuestion>
  </div>
);

export default PlanQuestions;
