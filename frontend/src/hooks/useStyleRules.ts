import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPost, apiPut } from '../utils/api';
import { readJson } from '../utils/readJson';

export interface StyleRuleDraft {
  text: string;
  /** Item ids. No item of the first list may be worn with an item of the second. */
  neverTogether?: [string[], string[]];
}

export interface StyleRule extends StyleRuleDraft {
  id: string;
}

const RULES = ['style rules'];
const PATH = '/api/style-rules';

async function requireSuccess(request: Promise<Response>, failure: string): Promise<Response> {
  const response = await request;
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error || failure);
  }
  return response;
}

/** If `add`, `change`, `remove` or `suggest` fails, it throws an error whose message can be shown. */
export function useStyleRules() {
  const queryClient = useQueryClient();
  const { data: rules, isError, refetch } = useQuery({
    queryKey: RULES,
    queryFn: () => readJson<StyleRule[]>(apiGet(PATH)),
  });
  const updateRules = (update: (rules: StyleRule[]) => StyleRule[]) =>
    queryClient.setQueryData<StyleRule[]>(RULES, current => current && update(current));

  const add = async (draft: StyleRuleDraft) => {
    const response = await requireSuccess(apiPost(PATH, draft), 'Failed to save your rule');
    const added: StyleRule = await response.json();
    updateRules(current => [...current, added]);
  };

  const change = async (id: string, draft: StyleRuleDraft) => {
    const response = await requireSuccess(apiPut(`${PATH}/${id}`, draft), 'Failed to save your rule');
    const changed: StyleRule = await response.json();
    updateRules(current => current.map(rule => (rule.id === id ? changed : rule)));
  };

  const remove = async (id: string) => {
    await requireSuccess(apiDelete(`${PATH}/${id}`), 'Failed to delete your rule');
    updateRules(current => current.filter(rule => rule.id !== id));
  };

  /** Reads the user's notes on past outfits. Costs an AI call, and saves nothing. */
  const suggest = async (): Promise<StyleRuleDraft[]> => {
    const response = await requireSuccess(apiPost(`${PATH}/suggestions`, {}), 'Failed to suggest rules');
    return response.json();
  };

  return { rules, loadFailed: isError, reload: refetch, add, change, remove, suggest };
}
