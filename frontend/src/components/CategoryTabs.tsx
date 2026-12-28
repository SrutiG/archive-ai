import React, { useEffect, useRef } from 'react';
import './CategoryTabs.css';
import './TabBar.css';
import type { CountedValue } from '../utils/filterItems';

interface CategoryTabsProps {
  /** What the categories are, for a screen reader. */
  label: string;
  /** How many match the search in each category. */
  counts: CountedValue[];
  chosen: string;
  onChoose: (category: string) => void;
}

/** Stays in view while the page scrolls. */
const CategoryTabs: React.FC<CategoryTabsProps> = ({ label, counts, chosen, onChoose }) => {
  const start = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const shownCategory = useRef(chosen);
  // The chosen one stays, also when the search finds nothing in it
  const isChosenMissing = chosen && !counts.some(({ value }) => value === chosen);
  const shownCounts = isChosenMissing ? [...counts, { value: chosen, count: 0 }] : counts;

  useEffect(() => {
    if (shownCategory.current === chosen || !start.current || !tabs.current) return;
    shownCategory.current = chosen;
    const chosenTab = tabs.current.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!chosenTab) return;
    // "See all" is gone after a click on it, so the keyboard goes on from here
    chosenTab.focus({ preventScroll: true });
    tabs.current.scrollLeft = chosenTab.offsetLeft - (tabs.current.clientWidth - chosenTab.offsetWidth) / 2;
    const isStuck = start.current.getBoundingClientRect().top < tabs.current.getBoundingClientRect().top;
    if (isStuck) {
      start.current.scrollIntoView();
    }
  }, [chosen]);

  const tab = (name: string, value: string, count: number) => (
    <button key={name} type="button" aria-pressed={chosen === value} onClick={() => onChoose(value)}>
      {name} <span>{count}</span>
    </button>
  );

  return (
    <>
      <div ref={start} className="CategoryTabs__start" />
      <div ref={tabs} className="TabBar" role="group" aria-label={label}>
        {tab('All', '', counts.reduce((sum, { count }) => sum + count, 0))}
        {shownCounts.map(({ value, count }) => tab(value, value, count))}
      </div>
    </>
  );
};

export default CategoryTabs;
