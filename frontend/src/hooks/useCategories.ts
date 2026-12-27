import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../utils/api';
import { readJson } from '../utils/readJson';

const NO_CATEGORIES: string[] = [];
const NO_SUBCATEGORIES: Record<string, string[]> = {};

/** The categories an item can have, and the subcategories of each. Both are empty until they have loaded. */
export function useCategories() {
  // They change only with a new version of the app
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => readJson<string[]>(apiGet('/api/categories')),
    staleTime: Infinity,
  });
  const subcategories = useQuery({
    queryKey: ['subcategories'],
    queryFn: () => readJson<Record<string, string[]>>(apiGet('/api/subcategories')),
    staleTime: Infinity,
  });
  return { categories: categories.data ?? NO_CATEGORIES, subcategories: subcategories.data ?? NO_SUBCATEGORIES };
}
