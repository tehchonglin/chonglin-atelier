"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Search, Trash2 } from "lucide-react";
import { colorToSwatch } from "@/lib/colors";
import { DEMO_WARDROBE } from "@/lib/demo-data";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type WardrobeItem,
} from "@/types/wardrobe";
import { useAtelier } from "@/components/AtelierProvider";
import { PinDetailSheet } from "@/components/PinDetailSheet";

const ASPECT_PATTERN = ["portrait", "tall", "soft", "square"] as const;

function aspectClass(item: WardrobeItem, index: number): string {
  if (item.category === "bottom") return "pin-tall";
  if (item.category === "accessory") return "pin-square";
  if (item.category === "shoes") return "pin-soft";
  return `pin-${ASPECT_PATTERN[index % ASPECT_PATTERN.length]}`;
}

export default function ClosetPage() {
  const { authMode, closetVersion, openUpload, setAnySheetOpen, showToast } =
    useAtelier();

  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [activeColor, setActiveColor] = useState("all");

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailEditing, setDetailEditing] = useState(false);

  const fetchItems = useCallback(async () => {
    if (authMode === "demo") {
      setItems(DEMO_WARDROBE);
      setError(null);
      setLoading(false);
      return;
    }
    if (authMode !== "authenticated") return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/items", { cache: "no-store" });
      const data = (await res.json()) as { items?: WardrobeItem[]; error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to load wardrobe items.");
        setItems([]);
      } else {
        setItems(data.items || []);
      }
    } catch {
      setError("Network error while loading closet.");
    } finally {
      setLoading(false);
    }
  }, [authMode]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems, closetVersion]);

  useEffect(() => {
    setAnySheetOpen(Boolean(detailId));
    return () => setAnySheetOpen(false);
  }, [detailId, setAnySheetOpen]);

  const paletteColors = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      const c = item.primary_color.trim().toLowerCase();
      if (c && !seen.has(c)) seen.set(c, colorToSwatch(c));
    }
    return Array.from(seen.entries()).slice(0, 8);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCat !== "all" && item.category !== activeCat) return false;
      if (activeColor !== "all" && item.primary_color.toLowerCase() !== activeColor) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.sub_category || ""} ${item.category} ${item.primary_color} ${item.formality || ""} ${item.style_tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, activeCat, activeColor, query]);

  const handleSaveEdit = async (id: string, updates: Partial<WardrobeItem>) => {
    if (authMode === "demo") {
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...updates } : it)));
      showToast("Updated garment (demo only)");
      return;
    }
    const res = await fetch(`/api/items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = (await res.json()) as { item?: WardrobeItem; error?: string };
    if (!res.ok || !data.item) {
      showToast(data.error || "Could not update garment");
      return;
    }
    setItems((prev) => prev.map((it) => (it.id === id ? data.item! : it)));
    showToast(`Updated ${data.item.name}`);
  };

  const handleDelete = async (target: WardrobeItem) => {
    if (authMode === "demo") {
      const idx = items.findIndex((i) => i.id === target.id);
      setItems((prev) => prev.filter((i) => i.id !== target.id));
      if (detailId === target.id) setDetailId(null);
      showToast(`Removed ${target.name}`, "Undo", () => {
        setItems((prev) => {
          const next = [...prev];
          next.splice(Math.max(0, idx), 0, target);
          return next;
        });
      });
      return;
    }

    const res = await fetch(`/api/items/${target.id}`, { method: "DELETE" });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || "Failed to delete garment");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== target.id));
    if (detailId === target.id) setDetailId(null);
    showToast(`Deleted ${target.name}`);
  };

  return (
    <section aria-label="Closet">
      <div className="page-bar">
        <div>
          <h1>Closet</h1>
          <p className="page-sub num">
            {loading
              ? "Loading wardrobe…"
              : `${filtered.length} ${filtered.length === 1 ? "piece" : "pieces"}`}
          </p>
        </div>
        <label className="search-pill">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search garments…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      <div className="filter-toolbar">
        <div className="chip-row" role="group" aria-label="Category filter">
          <button
            type="button"
            className="chip"
            aria-pressed={activeCat === "all"}
            onClick={() => setActiveCat("all")}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className="chip"
              aria-pressed={activeCat === cat}
              onClick={() => setActiveCat(cat)}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {paletteColors.length > 0 ? (
          <div className="swatch-filter" role="group" aria-label="Filter by color">
            <button
              type="button"
              className="swatch-btn swatch-all"
              aria-pressed={activeColor === "all"}
              aria-label="All colors"
              title="All colors"
              onClick={() => setActiveColor("all")}
            />
            {paletteColors.map(([color, hex]) => (
              <button
                key={color}
                type="button"
                className="swatch-btn"
                style={{ background: hex }}
                aria-pressed={activeColor === color}
                aria-label={color}
                title={color}
                onClick={() =>
                  setActiveColor((prev) => (prev === color ? "all" : color))
                }
              />
            ))}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="pa-empty">
          <p>{error}</p>
          <button type="button" className="pa-btn pa-btn-soft" onClick={() => void fetchItems()}>
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="pa-empty">
          <p>Loading your closet…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="pa-empty">
          <p>
            {items.length === 0
              ? "Your closet is empty. Upload your first garment to auto-tag it with NVIDIA Vision."
              : "No garments match your current filter."}
          </p>
          {items.length === 0 ? (
            <button type="button" className="pa-btn pa-btn-primary" onClick={openUpload}>
              + Add first garment
            </button>
          ) : (
            <button
              type="button"
              className="pa-btn pa-btn-soft"
              onClick={() => {
                setQuery("");
                setActiveCat("all");
                setActiveColor("all");
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="masonry">
          {filtered.map((item, idx) => (
            <article key={item.id} className={`pin ${aspectClass(item, idx)}`}>
              <div
                className="pin-media"
                role="button"
                tabIndex={0}
                aria-label={`Open ${item.name}`}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  setDetailEditing(false);
                  setDetailId(item.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setDetailEditing(false);
                    setDetailId(item.id);
                  }
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image_url} alt={item.name} loading="lazy" />
                <div className="pin-scrim">
                  <div />
                  <div className="pin-quick-row">
                    <button
                      type="button"
                      className="pin-icon-btn"
                      aria-label={`Edit ${item.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailEditing(true);
                        setDetailId(item.id);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="pin-icon-btn"
                      aria-label={`Delete ${item.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(item);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
              <div className="pin-meta">
                <span className="pin-title">{item.name}</span>
                <span className="pin-sub">
                  <span
                    className="color-dot"
                    style={{ background: colorToSwatch(item.primary_color) }}
                  />
                  {item.primary_color}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      <PinDetailSheet
        items={filtered}
        selectedId={detailId}
        startEditing={detailEditing}
        onSelect={(id) => {
          setDetailEditing(false);
          setDetailId(id);
        }}
        onClose={() => {
          setDetailId(null);
          setDetailEditing(false);
        }}
        onSaveEdit={handleSaveEdit}
        onDelete={handleDelete}
      />
    </section>
  );
}
