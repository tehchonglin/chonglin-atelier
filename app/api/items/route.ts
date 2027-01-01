import { NextRequest, NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
import { createDbClient } from "@/lib/db";
import { createNvidiaClient, extractJson, resolveGeminiModel } from "@/lib/nvidia";
import { AuthError, handleApiError } from "@/lib/api-error";
import { resolveCredentials } from "@/lib/session";
import {
  CATEGORIES,
  FORMALITIES,
  normalizeCategory,
  normalizeFormality,
  sanitizeStringArray,
  type VisionTagResult,
  type WardrobeItem,
} from "@/types/wardrobe";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export async function GET(request: NextRequest) {
  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const sql = createDbClient(resolved.creds.databaseUrl);

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category")?.trim().toLowerCase() || "";
    const formality = searchParams.get("formality")?.trim().toLowerCase() || "";

    const validCategory = (CATEGORIES as readonly string[]).includes(category)
      ? category
      : null;
    const validFormality = (FORMALITIES as readonly string[]).includes(formality)
      ? formality
      : null;

    let rows: Record<string, unknown>[];
    if (validCategory && validFormality) {
      rows = await sql`
        SELECT * FROM wardrobe_items
        WHERE category = ${validCategory} AND formality = ${validFormality}
        ORDER BY created_at DESC
      `;
    } else if (validCategory) {
      rows = await sql`
        SELECT * FROM wardrobe_items
        WHERE category = ${validCategory}
        ORDER BY created_at DESC
      `;
    } else if (validFormality) {
      rows = await sql`
        SELECT * FROM wardrobe_items
        WHERE formality = ${validFormality}
        ORDER BY created_at DESC
      `;
    } else {
      rows = await sql`
        SELECT * FROM wardrobe_items
        ORDER BY created_at DESC
      `;
    }

    return NextResponse.json({ items: rows as unknown as WardrobeItem[] });
  } catch (err) {
    return handleApiError(err, "Failed to load wardrobe items.");
  }
}

async function autoTagGarment(
  apiKey: string,
  visionModel: string,
  base64DataUrl: string,
  aiProvider?: "nvidia" | "gemini",
): Promise<VisionTagResult> {
  const nvidia = createNvidiaClient(apiKey, aiProvider);
  const model =
    aiProvider === "gemini" ? await resolveGeminiModel(apiKey, visionModel) : visionModel;
  const response = await nvidia.chat.completions.create({
    model,
    temperature: 0.2,
    max_tokens: 512,
    messages: [
      {
        role: "system",
        content:
          "You are a precise fashion archivist. Inspect the garment image and return ONLY valid JSON with no prose or markdown.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Classify this wardrobe item and return strict JSON with these exact keys:
{
  "name": "concise descriptive name, e.g. Olive Cotton Overshirt",
  "category": "top | bottom | outerwear | shoes | accessory",
  "sub_category": "specific garment type, e.g. t-shirt, overshirt, chinos, sneakers, watch",
  "primary_color": "main color name in lowercase, e.g. olive, navy, cream, charcoal",
  "secondary_color": "secondary color in lowercase or null",
  "formality": "casual | smart-casual | formal | athletic",
  "style_tags": ["2 to 5 short lowercase descriptors like minimalist, tailored, linen, relaxed"],
  "weather_fit": ["applicable subset of: hot, humid, mild, rainy, cold"]
}`,
          },
          {
            type: "image_url",
            image_url: { url: base64DataUrl },
          },
        ],
      },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Vision model returned an empty response.");
  }

  const parsed = extractJson<Partial<VisionTagResult>>(content);
  return {
    name: String(parsed.name || "Untitled Garment").trim().slice(0, 120),
    category: normalizeCategory(parsed.category),
    sub_category: parsed.sub_category
      ? String(parsed.sub_category).trim().toLowerCase().slice(0, 60)
      : null,
    primary_color:
      String(parsed.primary_color || "neutral").trim().toLowerCase().slice(0, 40),
    secondary_color: parsed.secondary_color
      ? String(parsed.secondary_color).trim().toLowerCase().slice(0, 40)
      : null,
    formality: normalizeFormality(parsed.formality),
    style_tags: sanitizeStringArray(parsed.style_tags, 6),
    weather_fit: sanitizeStringArray(parsed.weather_fit, 5),
  };
}

export async function POST(request: NextRequest) {
  let uploadedUrl: string | null = null;
  let blobTokenForCleanup: string | null = null;

  try {
    const resolved = await resolveCredentials();
    if (!resolved) throw new AuthError();
    const { databaseUrl, blobToken, nvidiaApiKey, aiProvider, visionModel } = resolved.creds;
    blobTokenForCleanup = blobToken;
    const sql = createDbClient(databaseUrl);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "An image file is required in the `file` field." },
        { status: 400 },
      );
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image uploads are supported." },
        { status: 400 },
      );
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Image must be non-empty and under 4 MB." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const ext = file.type === "image/webp" ? "webp" : "jpg";
    const safeSlug = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    const blob = await put(`wardrobe/${safeSlug}`, buffer, {
      access: "public",
      contentType: file.type,
      token: blobToken,
    });
    uploadedUrl = blob.url;

    const base64DataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    const tagged = await autoTagGarment(nvidiaApiKey, visionModel, base64DataUrl, aiProvider);

    const overrideName = formData.get("name")?.toString().trim();
    const overrideCategory = formData.get("category")?.toString().trim();
    const overrideSub = formData.get("sub_category")?.toString().trim();
    const overridePrimary = formData.get("primary_color")?.toString().trim();
    const overrideSecondary = formData.get("secondary_color")?.toString().trim();
    const overrideFormality = formData.get("formality")?.toString().trim();

    const name = overrideName || tagged.name;
    const category = overrideCategory
      ? normalizeCategory(overrideCategory)
      : tagged.category;
    const subCategory = overrideSub || tagged.sub_category;
    const primaryColor = (overridePrimary || tagged.primary_color).toLowerCase();
    const secondaryColor = overrideSecondary
      ? overrideSecondary.toLowerCase()
      : tagged.secondary_color;
    const formality = overrideFormality
      ? normalizeFormality(overrideFormality)
      : tagged.formality;

    const rows = await sql`
      INSERT INTO wardrobe_items (
        image_url,
        name,
        category,
        sub_category,
        primary_color,
        secondary_color,
        formality,
        style_tags,
        weather_fit
      )
      VALUES (
        ${blob.url},
        ${name},
        ${category},
        ${subCategory},
        ${primaryColor},
        ${secondaryColor},
        ${formality},
        ${tagged.style_tags},
        ${tagged.weather_fit}
      )
      RETURNING *
    `;

    return NextResponse.json(
      { item: rows[0] as unknown as WardrobeItem },
      { status: 201 },
    );
  } catch (err) {
    if (uploadedUrl && blobTokenForCleanup) {
      await del(uploadedUrl, { token: blobTokenForCleanup }).catch(() => {});
    }
    return handleApiError(err, "Failed to upload and tag garment.");
  }
}
