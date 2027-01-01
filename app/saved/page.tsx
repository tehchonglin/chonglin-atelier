"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DEMO_OUTFITS } from "@/lib/demo-data";
import type { SavedOutfit } from "@/types/wardrobe";
import { useAtelier } from "@/components/AtelierProvider";

export default function SavedPage() {
  const { authMode, showToast } = useAtelier();
  const [outfits, setOutfits] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSaved = useCallback(async () => {
    if (authMode === "demo") {
      setOutfits(DEMO_OUTFITS.slice(0, 3));
      setError(null);
      setLoading(false);
      return;
    }
    if (authMode !== "authenticated") return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/outfits/save", { cache: "no-store" });
      const data = (await res.json()) as { outfits?: SavedOutfit[]; error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to load saved boards.");
        setOutfits([]);
      } else {
        setOutfits(data.outfits || []);
      }
    } catch {
      setError("Network error while loading saved boards.");
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const handleRemove = async (target: SavedOutfit) => {
    if (authMode === "demo") {
      const idx = outfits.findIndex((o) => o.id === target.id);
      setOutfits((prev) => prev.filter((o) => o.id !== target.id));
      showToast(`Removed "${target.title}"`, "Undo", () => {
        setOutfits((prev) => {
          const next = [...prev];
          next.splice(Math.max(0, idx), 0, target);
          return next;
        });
      });
      return;
    }

    const res = await fetch(`/api/outfits/save?id=${encodeURIComponent(target.id)}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || "Could not remove outfit");
      return;
    }
    setOutfits((prev) => prev.filter((o) => o.id !== target.id));
    showToast(`Removed "${target.title}"`);
  };

  return (
    <section aria-label="Saved Boards">
      <div className="page-bar">
        <div>
          <h1>Saved Boards</h1>
          <p className="page-sub num">
            {loading ? "Loading boards…" : `${outfits.length} ${outfits.length === 1 ? "board" : "boards"}`}
          </p>
        </div>
      </div>

      {error ? (
        <div className="pa-empty">
          <p>{error}</p>
          <button type="button" className="pa-btn pa-btn-soft" onClick={() => void loadSaved()}>
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="pa-empty">
          <p>Loading saved outfits…</p>
        </div>
      ) : outfits.length === 0 ? (
        <div className="pa-empty">
          <p>No saved outfit boards yet. Generate looks in Stylist and tap Save.</p>
          <Link href="/stylist" className="pa-btn pa-btn-primary" style={{ textDecoration: "none" }}>
            Open Stylist
          </Link>
        </div>
      ) : (
        <div className="saved-grid">
          {outfits.map((look) => {
            const hero = look.items[0];
            const side = look.items.slice(1, 3);
            return (
              <article key={look.id} className="board-card">
                <div className="board-collage">
                  <div className="board-main">
                    {hero ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={hero.image_url} alt={hero.name} />
                    ) : null}
                  </div>
                  <div className="board-side">
                    {side.map((item) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={item.id} src={item.image_url} alt={item.name} />
                    ))}
                  </div>
                </div>
                <div className="board-meta">
                  <div>
                    <h2 className="board-title">{look.title}</h2>
                    <p className="board-sub">
                      {look.occasion}
                      {look.weather ? ` · ${look.weather}` : ""}
                      {` · ${look.items.length} pieces`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="pa-btn pa-btn-ghost pa-danger"
                    onClick={() => void handleRemove(look)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
