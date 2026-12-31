import type { Queryable } from './connection';

const INDEXES: Record<string, string> = {
  idx_users_auth_user: 'UNIQUE INDEX idx_users_auth_user ON users(auth_user_id)',
  idx_wardrobe_items_user: 'INDEX idx_wardrobe_items_user ON wardrobe_items(user_id)',
  idx_not_owned_pieces_kind: 'UNIQUE INDEX idx_not_owned_pieces_kind ON not_owned_pieces(user_id, kind)',
  idx_listing_matches_user: 'INDEX idx_listing_matches_user ON listing_matches(user_id)',
  idx_saved_outfits_user: 'INDEX idx_saved_outfits_user ON saved_outfits(user_id)',
  idx_outfit_pictures_user: 'INDEX idx_outfit_pictures_user ON outfit_pictures(user_id, created_at)',
  idx_own_photos_user: 'INDEX idx_own_photos_user ON own_photos(user_id)',
  idx_picture_grades_user: 'INDEX idx_picture_grades_user ON picture_grades(user_id)',
  idx_outfit_feedback_user: 'INDEX idx_outfit_feedback_user ON outfit_feedback(user_id)',
  idx_shown_outfits_user: 'INDEX idx_shown_outfits_user ON shown_outfits(user_id, created_at)',
  idx_outfit_sets_user: 'INDEX idx_outfit_sets_user ON outfit_sets(user_id)',
  idx_outfit_grades_user: 'INDEX idx_outfit_grades_user ON outfit_grades(user_id)',
  idx_outfit_comparisons_user: 'INDEX idx_outfit_comparisons_user ON outfit_comparisons(user_id)',
  idx_style_rules_user: 'INDEX idx_style_rules_user ON style_rules(user_id)',
  idx_explore_suggestions_user: 'INDEX idx_explore_suggestions_user ON explore_suggestions(user_id)',
};

/** It allowed one picture for each outfit, before the earlier ones were kept. */
const OLD_PICTURE_INDEX = 'idx_outfit_pictures_outfit';

export async function updateIndexes(transaction: Queryable): Promise<void> {
  const rows = await transaction.query<{ indexname: string }>(
    'SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()'
  );
  const existing = new Set(rows.map(row => row.indexname));
  for (const [name, definition] of Object.entries(INDEXES)) {
    if (!existing.has(name)) {
      await transaction.query(`CREATE ${definition}`);
    }
  }
  if (existing.has(OLD_PICTURE_INDEX)) {
    await transaction.query(`DROP INDEX ${OLD_PICTURE_INDEX}`);
  }
}
