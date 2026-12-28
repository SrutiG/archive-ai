import React from 'react';
import './ItemFilters.css';
import { usePlanDefaults } from '../hooks/usePlanDefaults';
import type { useSavedOutfitFilter } from '../hooks/useSavedOutfitFilter';
import { formatDegrees } from '../utils/temperature';

interface SavedOutfitFiltersProps {
  saved: ReturnType<typeof useSavedOutfitFilter>;
}

/** Narrows the saved outfits down to what can be worn today. */
const SavedOutfitFilters: React.FC<SavedOutfitFiltersProps> = ({ saved }) => {
  const { temperatureUnit } = usePlanDefaults();
  const { filter, changeFilter, clearFilter, bottomsCounts, weather, knowsComfort } = saved;
  const { search, bottoms, forWeather, forHours, noHairOrMakeup } = filter;
  // The chosen kind stays, also when no outfit has it any more
  const isBottomsMissing = bottoms && !bottomsCounts.some(({ value }) => value === bottoms);
  const bottomsChoices = isBottomsMissing ? [...bottomsCounts, { value: bottoms, count: 0 }] : bottomsCounts;

  const chip = (label: string, name: 'forWeather' | 'forHours' | 'noHairOrMakeup') => (
    <button type="button" aria-pressed={filter[name]} onClick={() => changeFilter({ [name]: !filter[name] })}>
      {label}
    </button>
  );

  return (
    <div className="ItemFilters">
      <div className="ItemFilters__chips" role="group" aria-label="Good for">
        {weather && chip(`For ${formatDegrees(weather.feelsLike, temperatureUnit)} in ${weather.city}`, 'forWeather')}
        {knowsComfort && chip('Comfortable for hours', 'forHours')}
        {chip('No hair or makeup', 'noHairOrMakeup')}
        <div className="ItemFilters__selects">
          <select aria-label="Bottoms" value={bottoms} onChange={event => changeFilter({ bottoms: event.target.value })}>
            <option value="">Any bottoms</option>
            {bottomsChoices.map(({ value, count }) => (
              <option key={value} value={value}>
                {value} ({count})
              </option>
            ))}
          </select>
        </div>
      </div>
      {(search || bottoms || forWeather || forHours || noHairOrMakeup) && (
        <div className="ItemFilters__summary">
          <span role="status">{describeCount(saved)}</span>
          <button type="button" className="ItemList__link" onClick={clearFilter}>
            Clear filters
          </button>
        </div>
      )}
      {hasNoMatch(saved) && <p className="SavedOutfits__empty">No saved outfit matches this search.</p>}
    </div>
  );
};

const hasNoMatch = ({ shown, isChecking, checkFailed }: SavedOutfitFiltersProps['saved']): boolean =>
  shown.length === 0 && !isChecking && !checkFailed;

function describeCount({ shown, isChecking, checkFailed }: SavedOutfitFiltersProps['saved']): string {
  if (isChecking) return 'Checking which saved outfits work without hair or makeup...';
  if (checkFailed) return "We couldn't check which outfits work without hair or makeup.";
  return `${shown.length} ${shown.length === 1 ? 'outfit' : 'outfits'}`;
}

export default SavedOutfitFilters;
