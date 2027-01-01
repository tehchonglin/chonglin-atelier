import { NextRequest, NextResponse } from "next/server";
import { del } from "@vercel/blob";
import { createDbClient } from "@/lib/db";
import { AuthError, handleApiError, isValidUuid } from "@/lib/api-error";
import { resolveCredentials } from "@/lib/session";
import {
  normalizeCategory,
  normalizeFormality,
  sanitizeStringArray,
  type WardrobeItem,
} from "@/types/wardrobe";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const sql = createDbClient(resolved.creds.databaseUrl);

    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const existingRows = await sql`
      SELECT * FROM wardrobe_items WHERE id = ${id}::uuid
    `;
    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }
    const current = existingRows[0] as unknown as WardrobeItem;

    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, 120)
        : current.name;
    const category =
      body.category !== undefined
        ? normalizeCategory(body.category)
        : current.category;
    const subCategory =
      body.sub_category !== undefined
        ? String(body.sub_category || "").trim().toLowerCase().slice(0, 60) || null
        : current.sub_category;
    const primaryColor =
      typeof body.primary_color === "string" && body.primary_color.trim()
        ? body.primary_color.trim().toLowerCase().slice(0, 40)
        : current.primary_color;
    const secondaryColor =
      body.secondary_color !== undefined
        ? String(body.secondary_color || "").trim().toLowerCase().slice(0, 40) || null
        : current.secondary_color;
    const formality =
      body.formality !== undefined
        ? normalizeFormality(body.formality)
        : current.formality;
    const styleTags =
      body.style_tags !== undefined
        ? sanitizeStringArray(body.style_tags, 8)
        : current.style_tags;
    const weatherFit =
      body.weather_fit !== undefined
        ? sanitizeStringArray(body.weather_fit, 6)
        : current.weather_fit;

    const updated = await sql`
      UPDATE wardrobe_items
      SET
        name = ${name},
        category = ${category},
        sub_category = ${subCategory},
        primary_color = ${primaryColor},
        secondary_color = ${secondaryColor},
        formality = ${formality},
        style_tags = ${styleTags},
        weather_fit = ${weatherFit}
      WHERE id = ${id}::uuid
      RETURNING *
    `;

    return NextResponse.json({ item: updated[0] as unknown as WardrobeItem });
  } catch (err) {
    return handleApiError(err, "Failed to update garment.");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const { databaseUrl, blobToken } = resolved.creds;
    const sql = createDbClient(databaseUrl);

    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
    }

    const deleted = await sql`
      DELETE FROM wardrobe_items
      WHERE id = ${id}::uuid
      RETURNING id, image_url
    `;

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    const imageUrl = String(deleted[0].image_url || "");
    if (imageUrl && blobToken) {
      await del(imageUrl, { token: blobToken }).catch((blobErr) => {
        console.warn("Could not delete blob asset:", blobErr);
      });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return handleApiError(err, "Failed to delete garment.");
  }
}
