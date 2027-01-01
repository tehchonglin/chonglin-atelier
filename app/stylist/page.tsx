"use client";

import React, { useState } from "react";
import { DEMO_OUTFITS, DEMO_WARDROBE_INSIGHT } from "@/lib/demo-data";
import {
  OCCASION_PRESETS,
  WEATHER_OPTIONS,
  type GeneratedOutfit,
  type OutfitGenerationResponse,
} from "@/types/wardrobe";
import { useAtelier } from "@/components/AtelierProvider";

export default function StylistPage() {
  const { authMode, showToast } = useAtelier();

  const [occasion, setOccasion] = useState<string>(OCCASION_PRESETS[0]);
  const [weather, setWeather] = useState<string>(WEATHER_OPTIONS[0]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [outfits, setOutfits] = useState<GeneratedOutfit[]>(() =>
    authMode === "demo"
      ? DEMO_OUTFITS.map((o) => ({
          title: o.title,
          item_ids: o.item_ids,
          items: o.items,
          styling_tip: o.styling_tip || "",
        }))
      : [],
  );
  const [insight, setInsight] = useState<string>(() =>
    authMode === "demo" ? DEMO_WARDROBE_INSIGHT : "",
  );
  const [savedTitles, setSavedTitles] = useState<Set<string>>(new Set());

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);

    if (authMode === "demo") {
      window.setTimeout(() => {
        const rotated = [...DEMO_OUTFITS];
        rotated.push(rotated.shift()!);
        setOutfits(
          rotated.map((o) => ({
            title: o.title,
            item_ids: o.item_ids,
            items: o.items,
            styling_tip: o.styling_tip || "",
          })),
        );
        setInsight(DEMO_WARDROBE_INSIGHT);
        setLoading(false);
        showToast(`Composed ${rotated.length} ${occasion} looks (demo)`);
      }, 450);
      return;
    }

    try {
      const res = await fetch("/api/outfits/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occasion, weather, notes }),
      });
      const data = (await res.json()) as Partial<OutfitGenerationResponse> & {
        error?: string;
      };
      if (!res.ok || !data.outfits) {
        setError(data.error || "Could not generate outfits.");
        return;
      }
      setOutfits(data.outfits);
      setInsight(data.wardrobe_insight || "");
      setSavedTitles(new Set());
      showToast(`Generated ${data.outfits.length} looks for ${occasion}`);
    } catch {
      setError("Network error while generating outfits.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (look: GeneratedOutfit) => {
    if (savedTitles.has(look.title)) return;
    if (authMode === "demo") {
      setSavedTitles((prev) => new Set(prev).add(look.title));
      showToast(`Saved "${look.title}" (demo mode)`);
      return;
    }

    try {
      const res = await fetch("/api/outfits/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: look.title,
          occasion,
          weather,
          item_ids: look.item_ids,
          styling_tip: look.styling_tip,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not save outfit");
        return;
      }
      setSavedTitles((prev) => new Set(prev).add(look.title));
      showToast(`Saved "${look.title}" to boards`);
    } catch {
      showToast("Network error while saving outfit");
    }
  };

  return (
    <section aria-label="Outfit Stylist">
      <div className="page-bar">
        <div>
          <h1>Outfit Shuffles</h1>
          <p className="page-sub">
            Visual outfit collages composed strictly from your archived pieces
          </p>
        </div>
      </div>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void handleGenerate();
        }}
      >
        <div className="composer-row">
          <span className="composer-label">Occasion</span>
          {OCCASION_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="chip"
              aria-pressed={occasion === preset}
              onClick={() => setOccasion(preset)}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="composer-row">
          <span className="composer-label">Weather</span>
          {WEATHER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              className="chip"
              aria-pressed={weather === opt}
              onClick={() => setWeather(opt)}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="notes-row">
          <input
            className="notes-input"
            type="text"
            placeholder="Optional styling notes — e.g. walking outdoors, no heavy layers…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            type="submit"
            className="pa-btn pa-btn-primary"
            disabled={loading}
          >
            {loading ? "Styling looks…" : "Generate outfits"}
          </button>
        </div>
      </form>

      {error ? (
        <div className="auth-error" style={{ marginBottom: 18 }} role="alert">
          {error}
        </div>
      ) : null}

      {insight ? (
        <div className="insight-banner">
          <strong>Wardrobe insight:</strong> {insight}
        </div>
      ) : null}

      {outfits.length === 0 ? (
        <div className="pa-empty">
          <p>Pick an occasion and weather above, then tap Generate outfits to compose looks from your closet.</p>
        </div>
      ) : (
        <div className="stylist-grid">
          {outfits.map((look) => {
            const isSaved = savedTitles.has(look.title);
            return (
              <article key={look.title} className="look-card">
                <div className="shuffles-stage">
                  {look.items.slice(0, 4).map((item, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`${look.title}-${item.id}`}
                      className={`shuffles-cutout shuffles-${idx}`}
                      src={item.image_url}
                      alt={item.name}
                    />
                  ))}
                </div>
                <div className="look-body">
                  <div className="look-head">
                    <div>
                      <div className="look-meta">
                        {occasion} · {weather}
                      </div>
                      <h2 className="look-title">{look.title}</h2>
                    </div>
                    <button
                      type="button"
                      className={`pa-btn ${isSaved ? "pa-btn-soft" : "pa-btn-primary"}`}
                      onClick={() => void handleSave(look)}
                    >
                      {isSaved ? "Saved" : "Save"}
                    </button>
                  </div>
                  <p className="look-tip">{look.styling_tip}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
