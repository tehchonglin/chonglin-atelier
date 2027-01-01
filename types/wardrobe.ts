export const CATEGORIES = [
  "top",
  "bottom",
  "outerwear",
  "shoes",
  "accessory",
] as const;

export type WardrobeCategory = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<WardrobeCategory, string> = {
  top: "Tops",
  bottom: "Bottoms",
  outerwear: "Outerwear",
  shoes: "Shoes",
  accessory: "Accessories",
};

export const FORMALITIES = [
  "casual",
  "smart-casual",
  "formal",
  "athletic",
] as const;

export type WardrobeFormality = (typeof FORMALITIES)[number];

export const FORMALITY_LABELS: Record<WardrobeFormality, string> = {
  casual: "Casual",
  "smart-casual": "Smart casual",
  formal: "Formal",
  athletic: "Athletic",
};

export const OCCASION_PRESETS = [
  "Smart Casual",
  "Office",
  "Date Night",
  "Casual Errands",
  "Gym / Athleisure",
] as const;

export const WEATHER_OPTIONS = [
  "Hot & Humid",
  "Rainy",
  "Air-Con / Cool",
] as const;

export const WEATHER_FIT_TAGS = [
  "hot",
  "humid",
  "mild",
  "rainy",
  "cold",
] as const;

export interface WardrobeItem {
  id: string;
  image_url: string;
  name: string;
  category: WardrobeCategory;
  sub_category: string | null;
  primary_color: string;
  secondary_color: string | null;
  formality: WardrobeFormality | null;
  style_tags: string[];
  weather_fit: string[];
  created_at: string;
}

export interface VisionTagResult {
  name: string;
  category: WardrobeCategory;
  sub_category: string | null;
  primary_color: string;
  secondary_color: string | null;
  formality: WardrobeFormality;
  style_tags: string[];
  weather_fit: string[];
}

export interface GeneratedOutfit {
  title: string;
  item_ids: string[];
  items: WardrobeItem[];
  styling_tip: string;
}

export interface OutfitGenerationResponse {
  outfits: GeneratedOutfit[];
  wardrobe_insight: string;
  occasion: string;
  weather: string;
}

export interface SavedOutfit {
  id: string;
  title: string;
  occasion: string;
  weather: string | null;
  item_ids: string[];
  items: WardrobeItem[];
  styling_tip: string | null;
  created_at: string;
}

export interface CategoryBreakdown {
  category: string;
  count: number;
}

export interface ColorBreakdown {
  color: string;
  count: number;
  percentage: number;
}

export interface MissingPieceRecommendation {
  item: string;
  category: string;
  why: string;
  unlocks: string;
}

export interface WardrobeAuditResult {
  summary: string;
  total_items: number;
  category_counts: CategoryBreakdown[];
  color_palette: ColorBreakdown[];
  stop_buying: {
    label: string;
    reason: string;
  }[];
  missing_pieces: MissingPieceRecommendation[];
}

export interface SetupStatus {
  database: boolean;
  blob: boolean;
  nvidia: boolean;
}

export function normalizeCategory(value: unknown): WardrobeCategory {
  const s = String(value ?? "").trim().toLowerCase();
  if ((CATEGORIES as readonly string[]).includes(s)) {
    return s as WardrobeCategory;
  }
  if (s.includes("shirt") || s.includes("tee") || s.includes("knit") || s.includes("sweater") || s.includes("blouse") || s.includes("polo")) {
    return "top";
  }
  if (s.includes("pant") || s.includes("jean") || s.includes("trouser") || s.includes("short") || s.includes("skirt") || s.includes("chino")) {
    return "bottom";
  }
  if (s.includes("jacket") || s.includes("coat") || s.includes("blazer") || s.includes("hoodie") || s.includes("cardigan") || s.includes("overshirt")) {
    return "outerwear";
  }
  if (s.includes("shoe") || s.includes("sneaker") || s.includes("boot") || s.includes("loafer") || s.includes("sandal")) {
    return "shoes";
  }
  return "accessory";
}

export function normalizeFormality(value: unknown): WardrobeFormality {
  const s = String(value ?? "").trim().toLowerCase().replace(/\s+/g, "-");
  if ((FORMALITIES as readonly string[]).includes(s)) {
    return s as WardrobeFormality;
  }
  if (s.includes("smart") || s.includes("business")) return "smart-casual";
  if (s.includes("formal") || s.includes("tailor") || s.includes("dress")) return "formal";
  if (s.includes("gym") || s.includes("sport") || s.includes("athl")) return "athletic";
  return "casual";
}

export function sanitizeStringArray(value: unknown, max = 8): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .map((v) => String(v ?? "").trim().toLowerCase())
        .filter((v) => v.length > 0 && v.length <= 40),
    ),
  ).slice(0, max);
}
