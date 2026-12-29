import { tokensUsed } from '../../aiClient';
import { TEXT_MODEL_PRICES } from '../../aiConfig';

/** On AI requests by this process so far. */
export const dollarsSpent = (): number =>
  Object.entries(tokensUsed).reduce((total, [model, { prompt, completion }]) => {
    const price = TEXT_MODEL_PRICES[model];
    return total + (prompt * price.prompt + completion * price.completion) / 1_000_000;
  }, 0);
