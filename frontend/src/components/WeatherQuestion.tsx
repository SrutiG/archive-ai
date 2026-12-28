import React from 'react';
import { Link } from 'react-router-dom';
import { useMissingWeather } from '../hooks/useMissingWeather';
import { describeWeather, type OutfitPlan } from '../utils/outfitPlan';
import { precipitationAt } from '../utils/temperature';
import PlanQuestion from './PlanQuestion';
import TemperatureSelect from './TemperatureSelect';

const ANY_TEMPERATURE = {
  'no city': 'Any, no city in your profile',
  'not loaded': "Any, your weather didn't load",
};

interface WeatherQuestionProps {
  plan: OutfitPlan;
  changePlan: (changes: Partial<OutfitPlan>) => void;
}

const WeatherQuestion: React.FC<WeatherQuestionProps> = ({ plan, changePlan }) => {
  const missing = useMissingWeather();
  const anyTemperature = missing ? ANY_TEMPERATURE[missing] : 'Any temperature';

  return (
    <PlanQuestion question="What's the weather?" answer={describeWeather(plan) ?? anyTemperature}>
      {missing === 'no city' && (
        <p><Link to="/profile">Add your city to your profile</Link> to start from the weather there.</p>
      )}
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
  );
};

export default WeatherQuestion;
