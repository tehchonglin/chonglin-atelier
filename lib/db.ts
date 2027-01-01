import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

export class ConfigError extends Error {
  readonly code: string;
  readonly status = 503;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ConfigError";
    this.code = code;
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

/**
 * Creates an ephemeral per-request Neon client so BYOK credentials
 * are never shared across users in a global singleton.
 */
export function createDbClient(databaseUrl: string): NeonQueryFunction<false, false> {
  return neon(databaseUrl);
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS wardrobe_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_url TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    sub_category TEXT,
    primary_color TEXT NOT NULL,
    secondary_color TEXT,
    formality TEXT,
    style_tags TEXT[] DEFAULT '{}',
    weather_fit TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS saved_outfits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    occasion TEXT NOT NULL,
    weather TEXT,
    item_ids UUID[] NOT NULL,
    styling_tip TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_wardrobe_items_created_at ON wardrobe_items (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_wardrobe_items_category ON wardrobe_items (category)`,
  `CREATE INDEX IF NOT EXISTS idx_wardrobe_items_formality ON wardrobe_items (formality)`,
  `CREATE INDEX IF NOT EXISTS idx_saved_outfits_created_at ON saved_outfits (created_at DESC)`,
];

export async function ensureSchema(databaseUrl: string): Promise<void> {
  const sql = createDbClient(databaseUrl);
  for (const stmt of SCHEMA_STATEMENTS) {
    await sql.query(stmt);
  }
}

export function isMissingTableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('relation "wardrobe_items" does not exist') ||
    message.includes('relation "saved_outfits" does not exist')
  );
}
