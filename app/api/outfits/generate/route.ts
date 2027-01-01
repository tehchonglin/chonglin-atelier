import { NextRequest, NextResponse } from "next/server";
import { createDbClient } from "@/lib/db";
import { createNvidiaClient, extractJson, resolveGeminiModel } from "@/lib/nvidia";
import { AuthError, handleApiError } from "@/lib/api-error";
import { resolveCredentials } from "@/lib/session";
import type { GeneratedOutfit, WardrobeItem } from "@/types/wardrobe";

interface RawOutfitPlan {
  outfits?: {
    title?: string;
    item_ids?: string[];
    styling_tip?: string;
  }[];
  wardrobe_insight?: string;
}

export async function POST(request: NextRequest) {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const { databaseUrl, nvidiaApiKey, aiProvider, stylistModel } = resolved.creds;
    const sql = createDbClient(databaseUrl);
    const nvidia = createNvidiaClient(nvidiaApiKey, aiProvider);

    const body = (await request.json()) as {
      occasion?: string;
      weather?: string;
      notes?: string;
    };

    const occasion = String(body.occasion || "Smart Casual").trim().slice(0, 80);
    const weather = String(body.weather || "Hot & Humid").trim().slice(0, 80);
    const notes = String(body.notes || "").trim().slice(0, 300);

    const rows = (await sql`
      SELECT * FROM wardrobe_items ORDER BY created_at DESC
    `) as unknown as WardrobeItem[];

    if (rows.length < 2) {
      return NextResponse.json(
        {
          error:
            "Add at least 2 garments to your closet before generating outfits.",
        },
        { status: 400 },
      );
    }

    const compactCatalog = rows.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      sub_category: item.sub_category,
      primary_color: item.primary_color,
      secondary_color: item.secondary_color,
      formality: item.formality,
      style_tags: item.style_tags,
      weather_fit: item.weather_fit,
    }));

    const itemById = new Map(rows.map((item) => [item.id, item]));

    const model =
      aiProvider === "gemini"
        ? await resolveGeminiModel(nvidiaApiKey, stylistModel)
        : stylistModel;
    const completion = await nvidia.chat.completions.create({
      model,
      temperature: 0.5,
      max_tokens: 1400,
      messages: [
        {
          role: "system",
          content:
            "You are a concise editorial wardrobe stylist. Compose cohesive outfits ONLY from the provided item IDs. Return strict JSON with no markdown or extra commentary.",
        },
        {
          role: "user",
          content: `Occasion: ${occasion}
Weather: ${weather}
${notes ? `Notes: ${notes}` : ""}

Wardrobe catalog JSON:
${JSON.stringify(compactCatalog)}

Return strict JSON matching this shape:
{
  "outfits": [
    {
      "title": "short 2-4 word look name",
      "item_ids": ["exact UUIDs from catalog above"],
      "styling_tip": "1-2 sentences on proportion, layering, tuck, or color pairing"
    }
  ],
  "wardrobe_insight": "1 crisp sentence flagging an over-represented staple or a single versatile piece that would unlock more looks for this occasion"
}

Rules:
- Generate 3 to 5 distinct outfits (fewer only if the closet has very few garments).
- Every UUID in item_ids MUST appear verbatim in the catalog above.
- Never invent garments not in the catalog.`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Stylist model returned an empty response.");
    }

    const parsed = extractJson<RawOutfitPlan>(content);
    const outfits: GeneratedOutfit[] = (parsed.outfits || [])
      .map((raw) => {
        const uniqueValidIds = Array.from(
          new Set(
            (raw.item_ids || []).filter(
              (id): id is string => typeof id === "string" && itemById.has(id),
            ),
          ),
        );
        const items = uniqueValidIds
          .map((id) => itemById.get(id))
          .filter((item): item is WardrobeItem => Boolean(item));
        return {
          title: String(raw.title || "Curated Look").trim().slice(0, 80),
          item_ids: uniqueValidIds,
          items,
          styling_tip: String(raw.styling_tip || "").trim().slice(0, 400),
        };
      })
      .filter((outfit) => outfit.items.length >= 2)
      .slice(0, 5);

    if (outfits.length === 0) {
      return NextResponse.json(
        {
          error:
            "The stylist could not assemble a complete look from your current items. Try adding a top, bottom, and footwear.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      outfits,
      wardrobe_insight: String(parsed.wardrobe_insight || "").trim(),
      occasion,
      weather,
    });
  } catch (err) {
    return handleApiError(err, "Failed to generate outfits.");
  }
}
