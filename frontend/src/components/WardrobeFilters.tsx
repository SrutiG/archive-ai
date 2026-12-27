import React from 'react';
import './WardrobeFilters.css';
import type { WardrobeItem } from '../App';

interface WardrobeFiltersProps {
  items: WardrobeItem[];
  search: string;
  onSearchChange: (search: string) => void;
  category: string | null;
  onCategoryChange: (category: string | null) => void;
}

const WardrobeFilters: React.FC<WardrobeFiltersProps> = ({
  items,
  search,
  onSearchChange,
  category,
  onCategoryChange,
}) => {
  const categories = [...new Set(items.map(item => item.category))];

  const chip = (label: string, value: string | null, count: number) => (
    <button
      key={label}
      type="button"
      className="WardrobeFilters__chip"
      aria-pressed={category === value}
      onClick={() => onCategoryChange(value)}
    >
      {label} ({count})
    </button>
  );

  return (
    <div className="WardrobeFilters">
      <input
        type="search"
        className="WardrobeFilters__search"
        aria-label="Search your wardrobe"
        placeholder="Search by name, brand or color"
        value={search}
        onChange={event => onSearchChange(event.target.value)}
      />
      <div className="WardrobeFilters__chips" role="group" aria-label="Category">
        {chip('All', null, items.length)}
        {categories.map(name => chip(name, name, items.filter(item => item.category === name).length))}
      </div>
    </div>
  );
};

export default WardrobeFilters;
