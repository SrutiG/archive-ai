import { useState } from 'react';
import type { ItemFormValues } from '../utils/itemForm';

export type ChangeItem = (changes: Partial<ItemFormValues>) => void;

/** What the user has entered about one item, starting from `initial`. */
export function useItemForm(initial: ItemFormValues) {
  const [initialValues] = useState(initial);
  const [values, setValues] = useState(initial);
  const change: ChangeItem = changes => setValues(current => ({ ...current, ...changes }));

  return { values, change, hasChanges: JSON.stringify(values) !== JSON.stringify(initialValues) };
}
