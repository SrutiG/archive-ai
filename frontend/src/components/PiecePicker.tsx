import React, { useState } from 'react';
import './PieceGrid.css';
import './PiecePicker.css';
import type { WardrobeItem } from '../App';
import { useStyleRules } from '../hooks/useStyleRules';
import { findClash } from '../utils/clashingPieces';
import { countCategories, filterItems, NO_FILTER } from '../utils/filterItems';
import StockPhotoImage from './StockPhotoImage';

interface PiecePickerProps {
  label: string;
  items: WardrobeItem[];
  /** The rest of the outfit. */
  wornWith: WardrobeItem[];
  /** The kind of clothes to show first. */
  startCategory?: string;
  onPick: (item: WardrobeItem) => void;
  apiUrl: string;
}

const describeClash = (clash?: WardrobeItem) => clash && `Your rule: never with ${clash.title}`;

/** Every piece that can go in an outfit, one kind at a time. Those that break a rule of the user come last, and say so. */
const PiecePicker: React.FC<PiecePickerProps> = ({ label, items, wornWith, startCategory, onPick, apiUrl }) => {
  const { rules = [] } = useStyleRules();
  const categories = countCategories(items);
  const [category, setCategory] = useState(startCategory ?? categories[0]?.value ?? '');
  const [search, setSearch] = useState('');
  const choices = filterItems(items, { ...NO_FILTER, category, search })
    .map(item => ({ item, warning: describeClash(findClash(item, wornWith, rules)) }))
    .sort((a, b) => Number(Boolean(a.warning)) - Number(Boolean(b.warning)));

  return (
    <section className="PiecePicker" aria-label={label}>
      <div className="PiecePicker__filters">
        <select aria-label="Kind of clothes" value={category} onChange={event => setCategory(event.target.value)}>
          {categories.map(({ value, count }) => (
            <option key={value} value={value}>{value} ({count})</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search your clothes"
          placeholder="Search"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>
      {choices.length === 0 && <p>Nothing else here matches.</p>}
      <ul className="PieceGrid">
        {choices.map(({ item, warning }) => (
          <li key={item.id}>
            <button type="button" onClick={() => onPick(item)} aria-label={[item.title, warning].filter(Boolean).join('. ')}>
              <StockPhotoImage item={item} apiUrl={apiUrl} loading="lazy" />
              {item.title}
              {warning && <small>{warning}</small>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default PiecePicker;
