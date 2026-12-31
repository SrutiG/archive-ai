-- Copies one user's wardrobe for the test bench, without photos, measurements or account details.
-- Replace USER_ID, and save the answer as snapshot.json in a private folder.
SELECT json_build_object(
  'wardrobe_items', (SELECT json_agg(json_strip_nulls(json_build_object(
    'id', id, 'title', title, 'category', category, 'sub_category', sub_category, 'description', description,
    'brand', brand, 'created_at', created_at, 'color_palette', color_palette, 'fabric', fabric, 'pattern', pattern,
    'silhouette', silhouette, 'silhouettes', silhouettes, 'fit', fit, 'formalities', formalities,
    'style_tags', style_tags, 'seasons', seasons, 'occasion_tags', occasion_tags,
    'warmth', warmth, 'sheerness', sheerness, 'layering', layering,
    'comfort', comfort, 'discomforts', discomforts, 'wearable_when', wearable_when
  ))) FROM wardrobe_items WHERE user_id = 'USER_ID'),
  'user_profiles', (SELECT json_agg(json_strip_nulls(json_build_object(
    'style_preferences', style_preferences, 'usual_boldness', usual_boldness, 'favorite_styles', favorite_styles,
    'preferred_fit', preferred_fit, 'favorite_colors', favorite_colors, 'comfort_needs', comfort_needs,
    'body_temperature', body_temperature,
    'hair_color', hair_color, 'hair_texture', hair_texture, 'hair_length', hair_length, 'hair_time', hair_time, 'hair_notes', hair_notes
  ))) FROM user_profiles WHERE user_id = 'USER_ID'),
  'style_rules', (SELECT json_agg(json_strip_nulls(json_build_object(
    'id', id, 'text', text, 'never_together', never_together, 'created_at', created_at
  ))) FROM style_rules WHERE user_id = 'USER_ID'),
  'saved_outfits', (SELECT json_agg(json_strip_nulls(json_build_object(
    'id', id, 'item_ids', item_ids, 'item_titles', item_titles, 'prompt', prompt, 'notes', notes,
    'created_at', created_at, 'saved', saved
  ))) FROM saved_outfits WHERE user_id = 'USER_ID'),
  'outfit_feedback', (SELECT json_agg(json_strip_nulls(json_build_object(
    'id', id, 'item_ids', item_ids, 'item_titles', item_titles, 'type', type, 'feedback', feedback,
    'prompt', prompt, 'created_at', created_at, 'outfit_id', outfit_id
  ))) FROM outfit_feedback WHERE user_id = 'USER_ID'),
  'outfit_comparisons', (SELECT json_agg(json_strip_nulls(json_build_object(
    'id', id, 'prompt', prompt, 'left_version', left_version, 'left_outfits', left_outfits,
    'right_version', right_version, 'right_outfits', right_outfits, 'choice', choice, 'notes', notes,
    'created_at', created_at
  ))) FROM outfit_comparisons WHERE user_id = 'USER_ID'),
  'shown_outfits', (SELECT json_agg(json_strip_nulls(json_build_object(
    'id', id, 'item_ids', item_ids, 'prompt', prompt, 'worn', worn, 'created_at', created_at
  ))) FROM (SELECT * FROM shown_outfits WHERE user_id = 'USER_ID' ORDER BY created_at DESC LIMIT 60) AS latest)
) AS snapshot;
