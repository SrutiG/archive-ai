import React, { useEffect, useRef } from 'react';
import './CategoryTabs.css';
import './TabBar.css';
import type { WardrobeItem } from '../App';
import { listCategories } from '../utils/filterItems';

interface CategoryTabsProps {
  /** The items to count, which are the ones that match the search. */
  items: WardrobeItem[];
  category: string;
  onChoose: (category: string) => void;
}

/** Stays in view while the page scrolls. */
const CategoryTabs: React.FC<CategoryTabsProps> = ({ items, category, onChoose }) => {
  const start = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const shownCategory = useRef(category);
  // The chosen one stays, also when the search finds nothing in it
  const categories = listCategories(items);
  const names = category && !categories.includes(category) ? [...categories, category] : categories;

  useEffect(() => {
    if (shownCategory.current === category || !start.current || !tabs.current) return;
    shownCategory.current = category;
    const chosen = tabs.current.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!chosen) return;
    // "See all" is gone after a click on it, so the keyboard goes on from here
    chosen.focus({ preventScroll: true });
    tabs.current.scrollLeft = chosen.offsetLeft - (tabs.current.clientWidth - chosen.offsetWidth) / 2;
    const isStuck = start.current.getBoundingClientRect().top < tabs.current.getBoundingClientRect().top;
    if (isStuck) {
      start.current.scrollIntoView();
    }
  }, [category]);

  const tab = (label: string, value: string, count: number) => (
    <button key={label} type="button" aria-pressed={category === value} onClick={() => onChoose(value)}>
      {label} <span>{count}</span>
    </button>
  );

  return (
    <>
      <div ref={start} className="CategoryTabs__start" />
      <div ref={tabs} className="TabBar" role="group" aria-label="Category">
        {tab('All', '', items.length)}
        {names.map(name => tab(name, name, items.filter(item => item.category === name).length))}
      </div>
    </>
  );
};

export default CategoryTabs;
