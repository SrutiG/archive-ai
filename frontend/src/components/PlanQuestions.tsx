import React from 'react';
import type { WardrobeItem } from '../App';
import { BOLDNESS_CHOICES, FORMALITY_CHOICES, MAX_ANSWER_LENGTH, meaningOf, USUAL_BOLDNESS_HINT, type OutfitPlan } from '../utils/outfitPlan';
import ItemAutocomplete from './ItemAutocomplete';
import OpenQuestion from './OpenQuestion';
import OutfitComfortField from './OutfitComfortField';
import PlanQuestion from './PlanQuestion';
import WeatherQuestion from './WeatherQuestion';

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
    <WeatherQuestion plan={plan} changePlan={changePlan} />
    <PlanQuestion question="How formal?" answer={plan.formality ?? ANY_FORMALITY}>
      <OpenQuestion
        name="formality"
        label="How formal?"
        hint="Casual is everyday clothes, like jeans and a t-shirt. Dressy casual suits dinner out. Formal suits a wedding."
        choices={FORMALITY_CHOICES}
        openChoice={ANY_FORMALITY}
        value={plan.formality}
        onChange={formality => changePlan({ formality })}
      />
    </PlanQuestion>
    <PlanQuestion question="How bold?" answer={meaningOf(plan.boldness, BOLDNESS_CHOICES) ?? ANY_BOLDNESS}>
      <OpenQuestion
        name="boldness"
        label="How bold?"
        hint={`${USUAL_BOLDNESS_HINT} Surprise is things you would not have put together yourself.`}
        choices={BOLDNESS_CHOICES}
        openChoice={ANY_BOLDNESS}
        value={plan.boldness}
        onChange={boldness => changePlan({ boldness })}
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
