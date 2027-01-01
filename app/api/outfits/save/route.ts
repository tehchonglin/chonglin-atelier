import { NextRequest, NextResponse } from "next/server";
import { createDbClient } from "@/lib/db";
import { AuthError, handleApiError, isValidUuid } from "@/lib/api-error";
import { resolveCredentials } from "@/lib/session";
import type { SavedOutfit, WardrobeItem } from "@/types/wardrobe";

interface SavedOutfitRow {
  id: string;
  title: string;
  occasion: string;
  weather: string | null;
  item_ids: string[];
  styling_tip: string | null;
  created_at: string;
}

async function hydrateOutfits(
  databaseUrl: string,
  rows: SavedOutfitRow[],
): Promise<SavedOutfit[]> {
  const sql = createDbClient(databaseUrl);
  const allIds = Array.from(
    new Set(rows.flatMap((row) => row.item_ids || [])),
  );
  if (allIds.length === 0) {
    return rows.map((row) => ({ ...row, items: [] }));
  }

  const itemRows = (await sql`
    SELECT * FROM wardrobe_items WHERE id = ANY(${allIds}::uuid[])
  `) as unknown as WardrobeItem[];

  const byId = new Map(itemRows.map((item) => [item.id, item]));
  return rows.map((row) => ({
    ...row,
    items: (row.item_ids || [])
      .map((id) => byId.get(id))
      .filter((item): item is WardrobeItem => Boolean(item)),
  }));
}

export async function GET() {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const sql = createDbClient(resolved.creds.databaseUrl);

    const rows = (await sql`
      SELECT * FROM saved_outfits ORDER BY created_at DESC
    `) as unknown as SavedOutfitRow[];

    const outfits = await hydrateOutfits(resolved.creds.databaseUrl, rows);
    return NextResponse.json({ outfits });
  } catch (err) {
    return handleApiError(err, "Failed to load saved outfits.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const sql = createDbClient(resolved.creds.databaseUrl);

    const body = (await request.json()) as {
      title?: string;
      occasion?: string;
      weather?: string | null;
      item_ids?: string[];
      styling_tip?: string | null;
    };

    const title = String(body.title || "").trim().slice(0, 120);
    const occasion = String(body.occasion || "").trim().slice(0, 80);
    const weather = body.weather ? String(body.weather).trim().slice(0, 80) : null;
    const stylingTip = body.styling_tip
      ? String(body.styling_tip).trim().slice(0, 500)
      : null;
    const itemIds = Array.isArray(body.item_ids)
      ? Array.from(new Set(body.item_ids.filter((id) => isValidUuid(String(id)))))
      : [];

    if (!title || !occasion || itemIds.length === 0) {
      return NextResponse.json(
        { error: "Title, occasion, and at least one valid item ID are required." },
        { status: 400 },
      );
    }

    const inserted = (await sql`
      INSERT INTO saved_outfits (title, occasion, weather, item_ids, styling_tip)
      VALUES (${title}, ${occasion}, ${weather}, ${itemIds}::uuid[], ${stylingTip})
      RETURNING *
    `) as unknown as SavedOutfitRow[];

    const [hydrated] = await hydrateOutfits(resolved.creds.databaseUrl, inserted);
    return NextResponse.json({ outfit: hydrated }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "Failed to save outfit.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const sql = createDbClient(resolved.creds.databaseUrl);

    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id")?.trim() || "";

    if (!id) {
      try {
        const body = (await request.json()) as { id?: string };
        id = String(body.id || "").trim();
      } catch {
        // Ignore empty JSON body
      }
    }

    if (!isValidUuid(id)) {
      return NextResponse.json(
        { error: "Valid outfit ID is required." },
        { status: 400 },
      );
    }

    const deleted = await sql`
      DELETE FROM saved_outfits WHERE id = ${id}::uuid RETURNING id
    `;

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Saved outfit not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return handleApiError(err, "Failed to delete saved outfit.");
  }
}
