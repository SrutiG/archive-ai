import type { Queryable } from './connection';

/** Overalls were once saved as dresses, but they need a top, like any other bottoms. */
export async function moveOverallsToBottoms(transaction: Queryable): Promise<void> {
  await transaction.query(
    "UPDATE wardrobe_items SET category = 'Bottoms' WHERE category = 'Dresses' AND sub_category = 'Overalls'"
  );
}

/** Every hat once had the same type, so that a baseball cap got the example photo of a felt hat. */
export async function fileBaseballCaps(transaction: Queryable): Promise<void> {
  await transaction.query(
    "UPDATE wardrobe_items SET sub_category = 'Baseball Cap' WHERE sub_category = 'Hat' AND title ILIKE '%baseball cap%'"
  );
}
