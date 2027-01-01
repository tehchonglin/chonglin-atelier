"use client";

import React, { useEffect, useMemo, useState } from "react";
import { colorToSwatch } from "@/lib/colors";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  FORMALITIES,
  FORMALITY_LABELS,
  type WardrobeCategory,
  type WardrobeFormality,
  type WardrobeItem,
} from "@/types/wardrobe";
import { FluidSheet } from "@/components/FluidSheet";

interface PinDetailSheetProps {
  items: WardrobeItem[];
  selectedId: string | null;
  startEditing: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
  onSaveEdit: (id: string, updates: Partial<WardrobeItem>) => Promise<void>;
  onDelete: (item: WardrobeItem) => Promise<void>;
}

function computePairs(item: WardrobeItem, allItems: WardrobeItem[]): WardrobeItem[] {
  const diffCat = allItems.filter((c) => c.id !== item.id && c.category !== item.category);
  const score = (cand: WardrobeItem) => {
    let s = 0;
    if (cand.formality && cand.formality === item.formality) s += 2;
    if (cand.weather_fit.some((w) => item.weather_fit.includes(w))) s += 1;
    if (cand.primary_color !== item.primary_color) s += 1;
    return s;
  };
  return diffCat.sort((a, b) => score(b) - score(a)).slice(0, 4);
}

export function PinDetailSheet({
  items,
  selectedId,
  startEditing,
  onSelect,
  onClose,
  onSaveEdit,
  onDelete,
}: PinDetailSheetProps) {
  const [editing, setEditing] = useState(startEditing);
  const [saving, setSaving] = useState(false);

  const index = items.findIndex((i) => i.id === selectedId);
  const item = index >= 0 ? items[index] : null;

  const [name, setName] = useState("");
  const [category, setCategory] = useState<WardrobeCategory>("top");
  const [formality, setFormality] = useState<WardrobeFormality>("casual");
  const [primaryColor, setPrimaryColor] = useState("");

  useEffect(() => {
    setEditing(startEditing);
  }, [startEditing, selectedId]);

  useEffect(() => {
    if (!item) return;
    setName(item.name);
    setCategory(item.category);
    setFormality(item.formality || "casual");
    setPrimaryColor(item.primary_color);
  }, [item]);

  useEffect(() => {
    if (!selectedId || editing || items.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        const nextIdx = (index - 1 + items.length) % items.length;
        onSelect(items[nextIdx].id);
      } else if (e.key === "ArrowRight") {
        const nextIdx = (index + 1) % items.length;
        onSelect(items[nextIdx].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, editing, items, index, onSelect]);

  const pairs = useMemo(() => {
    if (!item) return [];
    return computePairs(item, items);
  }, [item, items]);

  const step = (delta: number) => {
    if (items.length < 2 || index < 0) return;
    const nextIdx = (index + delta + items.length) % items.length;
    setEditing(false);
    onSelect(items[nextIdx].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSaving(true);
    try {
      await onSaveEdit(item.id, {
        name: name.trim() || item.name,
        category,
        formality,
        primary_color: primaryColor.trim().toLowerCase() || item.primary_color,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FluidSheet
      open={Boolean(item)}
      onClose={onClose}
      ariaLabelledBy="detailTitle"
      size="lg"
    >
      {item ? (
        <>
          <div className="sheet-head">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                className="pa-btn pa-btn-soft"
                style={{ minHeight: 34, padding: "0 12px" }}
                onClick={() => step(-1)}
              >
                Prev
              </button>
              <span className="page-sub num" style={{ margin: 0 }}>
                {index + 1} / {items.length}
              </span>
              <button
                type="button"
                className="pa-btn pa-btn-soft"
                style={{ minHeight: 34, padding: "0 12px" }}
                onClick={() => step(1)}
              >
                Next
              </button>
            </div>
            <button
              type="button"
              className="pa-btn pa-btn-soft"
              style={{ minHeight: 34, padding: "0 14px" }}
              onClick={onClose}
            >
              Close
            </button>
          </div>

          {editing ? (
            <div className="detail-grid">
              <div className="detail-photo-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image_url} alt={item.name} />
              </div>
              <form className="detail-form" onSubmit={handleSubmit}>
                <h2 id="detailTitle">Edit garment</h2>
                <label className="pa-field">
                  <span>Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <div className="pa-field-row">
                  <label className="pa-field">
                    <span>Category</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as WardrobeCategory)}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                      ))}
                    </select>
                  </label>
                  <label className="pa-field">
                    <span>Formality</span>
                    <select
                      value={formality}
                      onChange={(e) => setFormality(e.target.value as WardrobeFormality)}
                    >
                      {FORMALITIES.map((f) => (
                        <option key={f} value={f}>{FORMALITY_LABELS[f]}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="pa-field">
                  <span>Primary color</span>
                  <input
                    type="text"
                    required
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                  />
                </label>
                <div className="detail-actions">
                  <button
                    type="button"
                    className="pa-btn pa-btn-soft"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="pa-btn pa-btn-primary" disabled={saving}>
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              <div className="detail-grid">
                <div className="detail-photo-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image_url} alt={item.name} />
                </div>
                <div className="detail-info">
                  <div className="detail-head-row">
                    <span className="pa-pill-tag">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    {item.formality ? (
                      <span className="pa-pill-tag">
                        {FORMALITY_LABELS[item.formality] || item.formality}
                      </span>
                    ) : null}
                  </div>
                  <h2 id="detailTitle">{item.name}</h2>
                  <p className="detail-color-row">
                    <span
                      className="color-dot"
                      style={{ background: colorToSwatch(item.primary_color) }}
                    />
                    {item.primary_color}
                    {item.sub_category ? ` · ${item.sub_category}` : ""}
                  </p>
                  {item.style_tags.length > 0 ? (
                    <div>
                      <span className="detail-label">Style tags</span>
                      <div className="detail-chips">
                        {item.style_tags.map((tag) => (
                          <span key={tag} className="pa-tag">{tag}</span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {item.weather_fit.length > 0 ? (
                    <div>
                      <span className="detail-label">Weather fit</span>
                      <div className="detail-chips">
                        {item.weather_fit.map((fit) => (
                          <span key={fit} className="pa-tag">{fit}</span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="detail-actions">
                    <button
                      type="button"
                      className="pa-btn pa-btn-primary"
                      onClick={() => setEditing(true)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="pa-btn pa-btn-danger-glass"
                      onClick={() => void onDelete(item)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>

              {pairs.length > 0 ? (
                <div className="detail-pairs">
                  <span className="detail-label">Pairs well with</span>
                  <div className="pairs-grid">
                    {pairs.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="pair-card"
                        onClick={() => onSelect(p.id)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image_url} alt={p.name} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </>
      ) : null}
    </FluidSheet>
  );
}
