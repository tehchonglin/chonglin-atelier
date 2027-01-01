CREATE TABLE IF NOT EXISTS wardrobe_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,       -- top | bottom | outerwear | shoes | accessory
  sub_category TEXT,            -- e.g., t-shirt, overshirt, chinos, sneakers, watch
  primary_color TEXT NOT NULL,
  secondary_color TEXT,
  formality TEXT,               -- casual | smart-casual | formal | athletic
  style_tags TEXT[] DEFAULT '{}',
  weather_fit TEXT[] DEFAULT '{}', -- e.g., hot, humid, mild, rainy, cold
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saved_outfits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  occasion TEXT NOT NULL,
  weather TEXT,
  item_ids UUID[] NOT NULL,
  styling_tip TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wardrobe_items_created_at ON wardrobe_items (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wardrobe_items_category ON wardrobe_items (category);
CREATE INDEX IF NOT EXISTS idx_wardrobe_items_formality ON wardrobe_items (formality);
CREATE INDEX IF NOT EXISTS idx_saved_outfits_created_at ON saved_outfits (created_at DESC);
