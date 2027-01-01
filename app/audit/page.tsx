"use client";

import React, { useState } from "react";
import { colorToSwatch } from "@/lib/colors";
import { DEMO_AUDIT } from "@/lib/demo-data";
import { CATEGORY_LABELS, type WardrobeCategory, type WardrobeAuditResult } from "@/types/wardrobe";
import { useAtelier } from "@/components/AtelierProvider";

export default function AuditPage() {
  const { authMode, showToast } = useAtelier();
  const [audit, setAudit] = useState<WardrobeAuditResult | null>(() =>
    authMode === "demo" ? DEMO_AUDIT : null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAudit = async () => {
    setError(null);
    setLoading(true);
    if (authMode === "demo") {
      window.setTimeout(() => {
        setAudit(DEMO_AUDIT);
        setLoading(false);
        showToast("Audited 9 sample garments (demo)");
      }, 400);
      return;
    }

    try {
      const res = await fetch("/api/audit", { method: "POST" });
      const data = (await res.json()) as { audit?: WardrobeAuditResult; error?: string };
      if (!res.ok || !data.audit) {
        setError(data.error || "Could not run wardrobe gap audit.");
        return;
      }
      setAudit(data.audit);
      showToast(`Audited ${data.audit.total_items} garments`);
    } catch {
      setError("Network error while running wardrobe audit.");
    } finally {
      setLoading(false);
    }
  };

  const maxCatCount = audit
    ? Math.max(1, ...audit.category_counts.map((c) => c.count))
    : 1;

  return (
    <section aria-label="Wardrobe Audit">
      <div className="page-bar">
        <div>
          <h1>Wardrobe Audit</h1>
          <p className="page-sub">
            Bento overview of category mix, color spectrum, and gaps
          </p>
        </div>
        <button
          type="button"
          className="pa-btn pa-btn-primary"
          disabled={loading}
          onClick={() => void runAudit()}
        >
          {loading ? "Auditing…" : "Run gap audit"}
        </button>
      </div>

      {error ? (
        <div className="auth-error" style={{ marginBottom: 18 }} role="alert">
          {error}
        </div>
      ) : null}

      {!audit ? (
        <div className="pa-empty">
          <p>Run a gap audit to analyze your category balance, palette distribution, overlaps, and top 3 missing pieces.</p>
          <button
            type="button"
            className="pa-btn pa-btn-primary"
            disabled={loading}
            onClick={() => void runAudit()}
          >
            Run gap audit
          </button>
        </div>
      ) : (
        <div className="audit-wrap">
          {audit.summary ? (
            <div className="insight-banner" style={{ marginBottom: 0 }}>
              <strong>Summary:</strong> {audit.summary}
            </div>
          ) : null}

          <div className="audit-kpis">
            <div className="audit-tile kpi-tile">
              <span className="kpi-num">{audit.total_items}</span>
              <span className="kpi-label">Pieces archived</span>
            </div>
            <div className="audit-tile kpi-tile">
              <span className="kpi-num">{audit.color_palette.length}</span>
              <span className="kpi-label">Active palette tones</span>
            </div>
            <div className="audit-tile kpi-tile">
              <span className="kpi-num">{audit.stop_buying.length}</span>
              <span className="kpi-label">Overlaps flagged</span>
            </div>
            <div className="audit-tile kpi-tile">
              <span className="kpi-num">{audit.missing_pieces.length}</span>
              <span className="kpi-label">High-impact gaps</span>
            </div>
          </div>

          <div className="audit-grid">
            <div className="audit-tile">
              <h2>Category distribution</h2>
              <div className="bar-stack">
                {audit.category_counts.map((c) => (
                  <div key={c.category} className="bar-row">
                    <span>
                      {CATEGORY_LABELS[c.category as WardrobeCategory] || c.category}
                    </span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          transform: `scaleX(${(c.count / maxCatCount).toFixed(3)})`,
                        }}
                      />
                    </div>
                    <span className="num">{c.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="audit-tile">
              <h2>Color palette</h2>
              <div className="spectrum-bar">
                {audit.color_palette.map((c) => (
                  <span
                    key={c.color}
                    className="spectrum-seg"
                    style={{
                      width: `${Math.max(4, c.percentage)}%`,
                      background: colorToSwatch(c.color),
                    }}
                    title={`${c.color} ${c.percentage}%`}
                  />
                ))}
              </div>
              <div className="swatch-list">
                {audit.color_palette.map((c) => (
                  <div key={c.color} className="swatch-row">
                    <span className="swatch-left">
                      <span
                        className="color-dot"
                        style={{ background: colorToSwatch(c.color) }}
                      />
                      {c.color}
                    </span>
                    <span className="num">
                      {c.percentage}% ({c.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {audit.stop_buying.length > 0 ? (
            <div className="audit-tile">
              <h2>Stop buying</h2>
              <div className="stop-grid">
                {audit.stop_buying.map((s) => (
                  <div key={s.label} className="stop-item">
                    <strong>{s.label}</strong>
                    <p>{s.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="audit-missing">
            <h2>Top 3 missing pieces</h2>
            <div className="missing-grid">
              {audit.missing_pieces.map((m, i) => (
                <article key={m.item} className="missing-card">
                  <div className="missing-top">
                    <span
                      className="missing-swatch"
                      style={{ background: colorToSwatch(m.item) }}
                    />
                    <span className="pa-pill-tag">
                      {CATEGORY_LABELS[m.category as WardrobeCategory] || m.category}
                    </span>
                    <span className="missing-idx num">0{i + 1}</span>
                  </div>
                  <h3>{m.item}</h3>
                  <p>{m.why}</p>
                  {m.unlocks ? <span className="missing-unlock">{m.unlocks}</span> : null}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
