import { NextResponse } from "next/server";
import { createDbClient } from "@/lib/db";
import { createNvidiaClient, extractJson, resolveGeminiModel } from "@/lib/nvidia";
import { AuthError, handleApiError } from "@/lib/api-error";
import { resolveCredentials } from "@/lib/session";
import {
  CATEGORIES,
  type CategoryBreakdown,
  type ColorBreakdown,
  type WardrobeAuditResult,
  type WardrobeItem,
} from "@/types/wardrobe";

interface RawAuditLlm {
  summary?: string;
  stop_buying?: { label?: string; reason?: string }[];
  missing_pieces?: {
    item?: string;
    category?: string;
    why?: string;
    unlocks?: string;
  }[];
}

export async function POST() {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const { databaseUrl, nvidiaApiKey, aiProvider, stylistModel } = resolved.creds;
    const sql = createDbClient(databaseUrl);
    const nvidia = createNvidiaClient(nvidiaApiKey, aiProvider);

    const rows = (await sql`
      SELECT * FROM wardrobe_items ORDER BY created_at DESC
    `) as unknown as WardrobeItem[];

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Add items to your closet before running a wardrobe audit." },
        { status: 400 },
      );
    }

    const categoryMap = new Map<string, number>(
      CATEGORIES.map((category) => [category, 0]),
    );
    const colorMap = new Map<string, number>();

    for (const item of rows) {
      categoryMap.set(item.category, (categoryMap.get(item.category) || 0) + 1);
      const color = (item.primary_color || "neutral").trim().toLowerCase();
      colorMap.set(color, (colorMap.get(color) || 0) + 1);
    }

    const categoryCounts: CategoryBreakdown[] = CATEGORIES.map((category) => ({
      category,
      count: categoryMap.get(category) || 0,
    }));

    const total = rows.length;
    const colorPalette: ColorBreakdown[] = Array.from(colorMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([color, count]) => ({
        color,
        count,
        percentage: Math.round((count / total) * 100),
      }));

    const compactCatalog = rows.map((item) => ({
      name: item.name,
      category: item.category,
      sub_category: item.sub_category,
      primary_color: item.primary_color,
      secondary_color: item.secondary_color,
      formality: item.formality,
      style_tags: item.style_tags,
      weather_fit: item.weather_fit,
    }));

    const model =
      aiProvider === "gemini"
        ? await resolveGeminiModel(nvidiaApiKey, stylistModel)
        : stylistModel;
    const completion = await nvidia.chat.completions.create({
      model,
      temperature: 0.4,
      max_tokens: 1100,
      messages: [
        {
          role: "system",
          content:
            "You are a sharp, practical wardrobe editor. Audit the user's closet for duplication and highest-leverage gaps. Return ONLY valid JSON.",
        },
        {
          role: "user",
          content: `Total garments: ${total}
Category breakdown: ${JSON.stringify(categoryCounts)}
Color breakdown: ${JSON.stringify(colorPalette)}
Catalog: ${JSON.stringify(compactCatalog)}

Return strict JSON matching this shape:
{
  "summary": "2 concise sentences summarizing balance, palette cohesion, and strongest opportunity",
  "stop_buying": [
    {
      "label": "short over-represented item group, e.g. Dark casual tees",
      "reason": "1 sentence backed by actual items in the closet"
    }
  ],
  "missing_pieces": [
    {
      "item": "specific garment to add, e.g. Sand linen overshirt",
      "category": "top | bottom | outerwear | shoes | accessory",
      "why": "1 sentence on the gap it closes",
      "unlocks": "concrete pairings with existing pieces in the catalog"
    }
  ]
}

Rules:
- Provide 1 to 3 entries in stop_buying (reference only real overlaps from the catalog).
- Provide exactly 3 entries in missing_pieces ordered by highest outfit-multiplying impact.`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Stylist model returned an empty audit response.");
    }

    const parsed = extractJson<RawAuditLlm>(content);

    const result: WardrobeAuditResult = {
      summary: String(parsed.summary || "").trim(),
      total_items: total,
      category_counts: categoryCounts,
      color_palette: colorPalette,
      stop_buying: (parsed.stop_buying || [])
        .map((entry) => ({
          label: String(entry.label || "").trim(),
          reason: String(entry.reason || "").trim(),
        }))
        .filter((entry) => entry.label && entry.reason)
        .slice(0, 4),
      missing_pieces: (parsed.missing_pieces || [])
        .map((entry) => ({
          item: String(entry.item || "").trim(),
          category: String(entry.category || "").trim().toLowerCase(),
          why: String(entry.why || "").trim(),
          unlocks: String(entry.unlocks || "").trim(),
        }))
        .filter((entry) => entry.item && entry.why)
        .slice(0, 3),
    };

    return NextResponse.json({ audit: result });
  } catch (err) {
    return handleApiError(err, "Failed to run wardrobe gap audit.");
  }
}
