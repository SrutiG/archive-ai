import { useEffect, useRef } from 'react';

/** Scrolls to an element and focuses it each time `count` goes up. The element needs a tabIndex of -1. */
export function useBringIntoView(count: number) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (count === 0) return;
    element.current?.focus({ preventScroll: true });
    element.current?.scrollIntoView();
  }, [count]);

  return element;
}
