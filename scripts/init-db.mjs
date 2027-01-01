import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { neon } from "@neondatabase/serverless";

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Missing DATABASE_URL in environment or .env.local");
  process.exit(1);
}

const sql = neon(databaseUrl);
const schemaSql = readFileSync(resolve(process.cwd(), "db/schema.sql"), "utf8");

// Strip full-line comments and split statements safely on semicolons
const statements = schemaSql
  .split("\n")
  .map((line) => line.replace(/--.*$/, ""))
  .join("\n")
  .split(";")
  .map((stmt) => stmt.trim())
  .filter(Boolean);

for (const stmt of statements) {
  await sql.query(stmt);
}

console.log(`Initialized Neon Postgres schema (${statements.length} statements applied).`);
