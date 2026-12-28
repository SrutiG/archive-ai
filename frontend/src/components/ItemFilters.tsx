import React from 'react';
import './ItemFilters.css';
import type { WardrobeItem } from '../App';
import { COLOR_OPTIONS } from '../constants/wardrobeAttributes';
import { countBrands, countColors, countSubCategories, type CountedValue, type ItemFilter } from '../utils/filterItems';
import { countPieces } from '../utils/suggestedPieces';

type Details = Pick<ItemFilter, 'subCategory' | 'brand' | 'color'>;

interface ItemFiltersProps {
  /** The items to choose from, before these filters. */
  items: WardrobeItem[];
  filter: ItemFilter;
  shownCount: number;
  onChange: (details: Partial<Details>) => void;
}

const colorLabel = (color: string) => COLOR_OPTIONS.find(({ value }) => value === color)?.label ?? color;

/** Narrows a category or a search down by subcategory, brand and color. */
const ItemFilters: React.FC<ItemFiltersProps> = ({ items, filter, shownCount, onChange }) => {
  const { category, subCategory, brand, color } = filter;
  const subCategories = countSubCategories(items);

  const chip = (label: string, value: string, count: number) => (
    <button key={label} type="button" aria-pressed={subCategory === value} onClick={() => onChange({ subCategory: value })}>
      {label} {count}
    </button>
  );
  const options = (counted: CountedValue[], labelOf = (value: string) => value) =>
    counted.map(({ value, count }) => (
      <option key={value} value={value}>
        {labelOf(value)} ({count})
      </option>
    ));

  return (
    <div className="ItemFilters">
      {category && subCategories.length > 1 && (
        <div className="ItemFilters__chips" role="group" aria-label="Subcategory">
          {chip('All', '', items.length)}
          {subCategories.map(({ value, count }) => chip(value, value, count))}
        </div>
      )}
      <div className="ItemFilters__selects">
        <select aria-label="Brand" value={brand} onChange={event => onChange({ brand: event.target.value })}>
          <option value="">Any brand</option>
          {options(countBrands(items))}
        </select>
        <select aria-label="Color" value={color} onChange={event => onChange({ color: event.target.value })}>
          <option value="">Any color</option>
          {options(countColors(items), colorLabel)}
        </select>
      </div>
      <div className="ItemFilters__summary">
        <span role="status">{countPieces(shownCount)}</span>
        {(subCategory || brand || color) && (
          <button type="button" className="ItemList__link" onClick={() => onChange({ subCategory: '', brand: '', color: '' })}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
};

export default ItemFilters;
