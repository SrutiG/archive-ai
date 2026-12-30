import type { Database, Queryable } from './connection';
import { fileBaseballCaps, moveOverallsToBottoms } from './wardrobeFixes';

type Columns = Record<string, string>;

const OWNER = 'REFERENCES users(id) ON DELETE CASCADE';

/**
 * Every table, in an order where a table comes after the ones it refers to. To add a column, add it
 * here: databases that already have the table get the column on the next start. Lists and objects are
 * JSON, in TEXT columns unless they are JSONB.
 */
const TABLES: Record<string, Columns> = {
  users: {
    id: 'TEXT PRIMARY KEY',
    name: 'TEXT NOT NULL',
    created_at: 'TEXT NOT NULL',
    auth_user_id: 'TEXT',
  },
  user_data: {
    user_id: `TEXT PRIMARY KEY ${OWNER}`,
    outfit_generation_clicks: 'INTEGER DEFAULT 0',
    last_click_reset_date: 'TEXT',
    suggestions_dismissed_at: 'TEXT',
    pictures_per_day: 'INTEGER',
    outfit_generations_per_day: 'INTEGER',
    can_grade: 'BOOLEAN NOT NULL DEFAULT FALSE',
  },
  user_profiles: {
    user_id: `TEXT PRIMARY KEY ${OWNER}`,
    height: 'INTEGER',
    weight: 'INTEGER',
    height_unit: 'TEXT',
    weight_unit: 'TEXT',
    body_shape: 'TEXT',
    style_preferences: 'TEXT',
    favorite_brands: 'TEXT',
    usual_boldness: 'TEXT',
    shop_section: 'TEXT',
    favorite_styles: 'TEXT',
    preferred_fit: 'TEXT',
    favorite_colors: 'TEXT',
    comfort_needs: 'TEXT',
    body_temperature: 'TEXT',
    waist: 'NUMERIC',
    chest: 'NUMERIC',
    hips: 'NUMERIC',
    inseam: 'NUMERIC',
    shoe_size: 'TEXT',
    city: 'TEXT',
    measurements_unit: 'TEXT',
    hair_color: 'TEXT',
    hair_texture: 'TEXT',
    hair_length: 'TEXT',
    hair_time: 'TEXT',
    hair_notes: 'TEXT',
    skin_color: 'TEXT',
    skin_undertone: 'TEXT',
  },
  wardrobe_items: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    title: 'TEXT NOT NULL',
    category: 'TEXT NOT NULL',
    sub_category: 'TEXT',
    brand: 'TEXT',
    description: 'TEXT',
    image_url: 'TEXT',
    product_url: 'TEXT',
    color_palette: 'TEXT',
    fabric: 'TEXT',
    likely_fabric: 'TEXT',
    pattern: 'TEXT',
    silhouettes: 'TEXT',
    silhouette: 'TEXT',
    fit: 'TEXT',
    warmth: 'TEXT',
    sheerness: 'TEXT',
    layering: 'TEXT',
    comfort: 'TEXT',
    discomforts: 'TEXT',
    wearable_when: 'TEXT',
    formalities: 'TEXT',
    style_tags: 'TEXT',
    seasons: 'TEXT',
    occasion_tags: 'TEXT',
    care_notes: 'TEXT',
    measurements: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  not_owned_pieces: {
    user_id: `TEXT NOT NULL ${OWNER}`,
    kind: 'TEXT NOT NULL',
  },
  listing_matches: {
    item_id: 'TEXT PRIMARY KEY REFERENCES wardrobe_items(id) ON DELETE CASCADE',
    user_id: `TEXT NOT NULL ${OWNER}`,
    status: 'TEXT NOT NULL',
    listing: 'TEXT',
    details: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  saved_outfits: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    item_ids: 'TEXT',
    item_titles: 'TEXT NOT NULL',
    prompt: 'TEXT',
    notes: 'TEXT',
    justification: 'TEXT',
    styling_suggestions: 'TEXT',
    worn: 'TEXT',
    hair_tip: 'TEXT',
    style_metrics: 'JSONB',
    saved: 'BOOLEAN NOT NULL DEFAULT FALSE',
    created_at: 'TEXT NOT NULL',
  },
  // Every picture ever drawn. The newest one of an outfit is the one that the app shows
  outfit_pictures: {
    id: 'TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text',
    user_id: `TEXT NOT NULL ${OWNER}`,
    item_ids: 'TEXT NOT NULL',
    image_url: 'TEXT NOT NULL',
    pieces_drawn: 'TEXT NOT NULL',
    prompt: 'TEXT',
    model: 'TEXT',
    app_version: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  picture_grades: {
    picture_id: 'TEXT PRIMARY KEY REFERENCES outfit_pictures(id) ON DELETE CASCADE',
    user_id: `TEXT NOT NULL ${OWNER}`,
    is_right: 'BOOLEAN NOT NULL',
    problems: 'TEXT NOT NULL',
    created_at: 'TEXT NOT NULL',
  },
  outfit_feedback: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    outfit_id: 'TEXT REFERENCES saved_outfits(id) ON DELETE SET NULL',
    item_ids: 'TEXT',
    item_titles: 'TEXT NOT NULL',
    type: 'TEXT NOT NULL',
    feedback: 'TEXT',
    prompt: 'TEXT',
    style_metrics: 'JSONB',
    created_at: 'TEXT NOT NULL',
  },
  // One row for each time that someone asks for outfits, with what is needed to tell later why they came out that way
  outfit_sets: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    prompt: 'TEXT',
    comfort: 'TEXT',
    selected_item_ids: 'TEXT',
    fahrenheit: 'INTEGER',
    model: 'TEXT NOT NULL',
    app_version: 'TEXT',
    left_out: 'TEXT NOT NULL',
    created_at: 'TEXT NOT NULL',
  },
  shown_outfits: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    set_id: 'TEXT REFERENCES outfit_sets(id) ON DELETE SET NULL',
    item_ids: 'TEXT NOT NULL',
    item_titles: 'TEXT',
    pieces: 'TEXT',
    prompt: 'TEXT',
    justification: 'TEXT',
    styling_suggestions: 'TEXT',
    worn: 'TEXT',
    hair_tip: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  outfit_grades: {
    outfit_id: 'TEXT PRIMARY KEY REFERENCES shown_outfits(id) ON DELETE CASCADE',
    user_id: `TEXT NOT NULL ${OWNER}`,
    verdict: 'TEXT',
    fits_request: 'BOOLEAN',
    unwanted_suggestions: 'TEXT NOT NULL',
    note: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  outfit_comparisons: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    prompt: 'TEXT NOT NULL',
    left_version: 'TEXT NOT NULL',
    left_outfits: 'TEXT NOT NULL',
    right_version: 'TEXT NOT NULL',
    right_outfits: 'TEXT NOT NULL',
    choice: 'TEXT',
    notes: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  style_rules: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    text: 'TEXT NOT NULL',
    never_together: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  user_feedback_summary: {
    user_id: `TEXT PRIMARY KEY ${OWNER}`,
    summary: 'JSONB NOT NULL',
    updated_at: 'TEXT NOT NULL',
  },
  explore_suggestions: {
    id: 'TEXT PRIMARY KEY',
    user_id: `TEXT NOT NULL ${OWNER}`,
    title: 'TEXT NOT NULL',
    category: 'TEXT NOT NULL',
    description: 'TEXT',
    brand: 'TEXT',
    link: 'TEXT',
    image_url: 'TEXT',
    pairs_well_with: 'TEXT',
    created_at: 'TEXT NOT NULL',
  },
  explore_updates: {
    user_id: `TEXT PRIMARY KEY ${OWNER}`,
    last_update: 'TEXT',
  },
  city_forecasts: {
    asked_city: 'TEXT PRIMARY KEY',
    city: 'TEXT NOT NULL',
    feels_like: 'DOUBLE PRECISION NOT NULL',
    loaded_at: 'TEXT NOT NULL',
  },
  paid_calls: {
    day: 'TEXT PRIMARY KEY',
    calls: 'INTEGER NOT NULL',
  },
};

const INDEXES: Record<string, string> = {
  idx_users_auth_user: 'UNIQUE INDEX idx_users_auth_user ON users(auth_user_id)',
  idx_wardrobe_items_user: 'INDEX idx_wardrobe_items_user ON wardrobe_items(user_id)',
  idx_not_owned_pieces_kind: 'UNIQUE INDEX idx_not_owned_pieces_kind ON not_owned_pieces(user_id, kind)',
  idx_listing_matches_user: 'INDEX idx_listing_matches_user ON listing_matches(user_id)',
  idx_saved_outfits_user: 'INDEX idx_saved_outfits_user ON saved_outfits(user_id)',
  idx_outfit_pictures_user: 'INDEX idx_outfit_pictures_user ON outfit_pictures(user_id, created_at)',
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

/** Held while the schema changes, so that two servers starting at once do it one after the other. */
const SCHEMA_LOCK_ID = 727274;

/**
 * Creates whatever is missing. This runs on every start, next to live traffic, and even an ALTER or
 * CREATE with nothing to do locks its table. So it looks first, and changes only what it has to.
 */
export async function prepareSchema(database: Database): Promise<void> {
  await database.transaction(async transaction => {
    await transaction.query(`SELECT pg_advisory_xact_lock(${SCHEMA_LOCK_ID})`);
    await createMissingColumns(transaction);
    await updateIndexes(transaction);
    await moveOverallsToBottoms(transaction);
    await fileBaseballCaps(transaction);
  });
  await closePublicAccess(database);
}

async function createMissingColumns(transaction: Queryable): Promise<void> {
  const rows = await transaction.query<{ table_name: string; column_name: string }>(
    'SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()'
  );
  const existing = new Map<string, Set<string>>();
  for (const { table_name, column_name } of rows) {
    existing.set(table_name, (existing.get(table_name) ?? new Set()).add(column_name));
  }

  for (const [table, columns] of Object.entries(TABLES)) {
    const present = existing.get(table);
    if (!present) {
      const definitions = Object.entries(columns).map(([name, type]) => `${name} ${type}`);
      await transaction.query(`CREATE TABLE ${table} (${definitions.join(', ')})`);
      continue;
    }
    for (const [name, type] of Object.entries(columns)) {
      if (!present.has(name)) {
        await transaction.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
      }
    }
  }
}

async function updateIndexes(transaction: Queryable): Promise<void> {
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

/**
 * Closes Supabase's public data API. The browser holds the project's publishable key, which can read
 * any public table that has row level security off. The app reaches its tables only through this
 * server, which owns them and so is not restricted, so security is on with no policies.
 *
 * One table at a time, so that live traffic never waits for a lock on all of them.
 */
async function closePublicAccess(database: Database): Promise<void> {
  const open = await database.query<{ tablename: string }>(
    'SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND NOT rowsecurity'
  );
  for (const { tablename } of open) {
    if (tablename in TABLES) {
      await database.query(`ALTER TABLE ${tablename} ENABLE ROW LEVEL SECURITY`);
    }
  }
}
