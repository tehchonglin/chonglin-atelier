"use client";

import React, { useState } from "react";
import { ChevronRight, Eye, EyeOff, Lock } from "lucide-react";
import {
  DEFAULT_STYLIST_MODEL,
  DEFAULT_VISION_MODEL,
  detectAiProvider,
  getDefaultModels,
} from "@/lib/nvidia";
import { useAtelier } from "@/components/AtelierProvider";
import type { MaskedSession } from "@/lib/session";

export function AuthGate() {
  const {
    editingKeys,
    masked,
    setAuthenticated,
    enterDemo,
    cancelEditKeys,
    showToast,
  } = useAtelier();

  const isEditing = editingKeys && masked !== null;

  const [nvidiaApiKey, setNvidiaApiKey] = useState("");
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [blobToken, setBlobToken] = useState("");
  const [visionModel, setVisionModel] = useState(
    isEditing ? masked.visionModel : DEFAULT_VISION_MODEL,
  );
  const [stylistModel, setStylistModel] = useState(
    isEditing ? masked.stylistModel : DEFAULT_STYLIST_MODEL,
  );
  const [autoInitSchema, setAutoInitSchema] = useState(!isEditing);
  const [showOverrides, setShowOverrides] = useState(isEditing);

  const [showNvidia, setShowNvidia] = useState(false);
  const [showDb, setShowDb] = useState(false);
  const [showBlob, setShowBlob] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"idle" | "checking" | "done" | "error">("idle");

  const handleAiKeyChange = (value: string) => {
    setNvidiaApiKey(value);
    const trimmed = value.trim();
    if (!trimmed) return;
    if (/^AIza/i.test(trimmed) && visionModel.includes("/")) {
      const defaults = getDefaultModels("gemini");
      setVisionModel(defaults.visionModel);
      setStylistModel(defaults.stylistModel);
    } else if (/^nvapi-/i.test(trimmed) && /^gemini/i.test(visionModel)) {
      const defaults = getDefaultModels("nvidia");
      setVisionModel(defaults.visionModel);
      setStylistModel(defaults.stylistModel);
    }
  };

  const detectedProvider = nvidiaApiKey.trim()
    ? detectAiProvider(nvidiaApiKey)
    : isEditing
      ? masked.aiProvider
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isEditing && (!nvidiaApiKey.trim() || !databaseUrl.trim() || !blobToken.trim())) {
      setError("Enter your AI API key (NVIDIA or Gemini), Neon Postgres URL, and Vercel Blob token.");
      return;
    }

    setSubmitting(true);
    setStep("checking");

    try {
      const res = await fetch("/api/auth/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nvidiaApiKey: nvidiaApiKey.trim(),
          databaseUrl: databaseUrl.trim(),
          blobToken: blobToken.trim(),
          visionModel: visionModel.trim() || DEFAULT_VISION_MODEL,
          stylistModel: stylistModel.trim() || DEFAULT_STYLIST_MODEL,
          autoInitSchema,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        masked?: MaskedSession;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.masked) {
        setStep("error");
        setError(data.error || "Could not verify credentials.");
        setSubmitting(false);
        return;
      }

      setStep("done");
      setAuthenticated(data.masked, "cookie");
      showToast(
        isEditing
          ? "Keys & model overrides updated"
          : "Signed in — encrypted HttpOnly session active",
      );
    } catch {
      setStep("error");
      setError("Network error while verifying credentials.");
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-gate" aria-label="Connect your own backend and AI keys">
      <div className="auth-card">
        <div className="auth-head">
          <div className="auth-brand-row">
            <div className="auth-mark">
              <span className="auth-dot-logo" aria-hidden="true">CA</span>
              <span>Chonglin Atelier</span>
            </div>
            <span className="privacy-pill">
              <Lock size={13} aria-hidden="true" />
              AES-256 HttpOnly session
            </span>
          </div>
          <h1 className="auth-title">
            {isEditing ? "Edit backend & AI keys" : "Connect your own backend & AI keys"}
          </h1>
          <p className="auth-sub">
            {isEditing
              ? "Leave any secret field blank to keep your saved key. Update only what changed."
              : "Publicly hosted with zero shared database. Plug in your free-tier credentials to unlock your private lookbook."}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="cred-field">
            <div className="cred-label-row">
              <label className="cred-label" htmlFor="keyNvidia">
                AI API Key (NVIDIA or Gemini)
              </label>
              <a
                className="cred-hint"
                href={
                  detectedProvider === "gemini"
                    ? "https://aistudio.google.com/apikey"
                    : "https://build.nvidia.com"
                }
                target="_blank"
                rel="noreferrer"
              >
                {isEditing
                  ? detectedProvider === "gemini"
                    ? "Gemini · Keep blank"
                    : detectedProvider === "nvidia"
                      ? "NVIDIA · Keep blank"
                      : "Keep blank to reuse"
                  : detectedProvider === "gemini"
                    ? "Detected: Google Gemini ↗"
                    : "NVIDIA / AI Studio ↗"}
              </a>
            </div>
            <div className="cred-input-wrap">
              <input
                id="keyNvidia"
                type={showNvidia ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  isEditing
                    ? `Current: ${masked.nvidiaMasked}`
                    : "nvapi-… or AIza…"
                }
                value={nvidiaApiKey}
                onChange={(e) => handleAiKeyChange(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                aria-label={showNvidia ? "Hide AI API key" : "Show AI API key"}
                onClick={() => setShowNvidia((v) => !v)}
              >
                {showNvidia ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="cred-field">
            <div className="cred-label-row">
              <label className="cred-label" htmlFor="keyDb">Neon Postgres URL</label>
              <span className="cred-hint">
                {isEditing ? "Keep blank to reuse" : "Free tier via neon.tech"}
              </span>
            </div>
            <div className="cred-input-wrap">
              <input
                id="keyDb"
                type={showDb ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  isEditing
                    ? `Current: ${masked.dbHost}`
                    : "postgresql://user:pass@ep-….neon.tech/neondb?sslmode=require"
                }
                value={databaseUrl}
                onChange={(e) => setDatabaseUrl(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                aria-label={showDb ? "Hide Neon Postgres URL" : "Show Neon Postgres URL"}
                onClick={() => setShowDb((v) => !v)}
              >
                {showDb ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="cred-field">
            <div className="cred-label-row">
              <label className="cred-label" htmlFor="keyBlob">Vercel Blob Token</label>
              <span className="cred-hint">
                {isEditing ? "Keep blank to reuse" : "BLOB_READ_WRITE_TOKEN"}
              </span>
            </div>
            <div className="cred-input-wrap">
              <input
                id="keyBlob"
                type={showBlob ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  isEditing
                    ? `Current: ${masked.blobMasked}`
                    : "vercel_blob_rw_xxxxxxxxxxxxxxxx"
                }
                value={blobToken}
                onChange={(e) => setBlobToken(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                aria-label={showBlob ? "Hide Vercel Blob token" : "Show Vercel Blob token"}
                onClick={() => setShowBlob((v) => !v)}
              >
                {showBlob ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <label className="auth-toggle">
            <input
              type="checkbox"
              checked={autoInitSchema}
              onChange={(e) => setAutoInitSchema(e.target.checked)}
            />
            <span>
              Auto-initialize <code>wardrobe_items</code> &amp; <code>saved_outfits</code> tables on first sign-in
            </span>
          </label>

          <div>
            <button
              type="button"
              className="disclosure-btn"
              aria-expanded={showOverrides}
              aria-controls="overridesPanel"
              onClick={() => setShowOverrides((v) => !v)}
            >
              <ChevronRight size={14} aria-hidden="true" />
              Model overrides (optional)
            </button>
            {showOverrides ? (
              <div className="override-panel" id="overridesPanel">
                <div className="cred-field">
                  <label className="cred-label" htmlFor="optVision">VISION_MODEL</label>
                  <div className="cred-input-wrap">
                    <input
                      id="optVision"
                      className="no-eye"
                      type="text"
                      value={visionModel}
                      onChange={(e) => setVisionModel(e.target.value)}
                    />
                  </div>
                </div>
                <div className="cred-field">
                  <label className="cred-label" htmlFor="optStylist">STYLIST_MODEL</label>
                  <div className="cred-input-wrap">
                    <input
                      id="optStylist"
                      className="no-eye"
                      type="text"
                      value={stylistModel}
                      onChange={(e) => setStylistModel(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {step !== "idle" ? (
            <div className="verify-well" aria-live="polite">
              <div className="verify-row">
                <span>Neon Postgres connection</span>
                <span className={`verify-state ${step === "done" ? "is-ok" : step === "error" ? "is-err" : ""}`}>
                  {step === "checking" ? "Checking…" : step === "done" ? "Connected ✓" : "Failed"}
                </span>
              </div>
              <div className="verify-row">
                <span>Schema &amp; encrypted session</span>
                <span className={`verify-state ${step === "done" ? "is-ok" : ""}`}>
                  {step === "checking" ? "Preparing…" : step === "done" ? "Ready ✓" : "Waiting"}
                </span>
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="auth-error" role="alert">
              {error}
            </div>
          ) : null}

          <div className="auth-actions">
            <div className="auth-actions-row">
              <button
                type="submit"
                className="pa-btn pa-btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? "Verifying…"
                  : isEditing
                    ? "Save changes"
                    : "Connect & Sign in"}
              </button>
              {isEditing ? (
                <button
                  type="button"
                  className="pa-btn pa-btn-soft"
                  onClick={cancelEditKeys}
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  className="pa-btn pa-btn-soft"
                  onClick={enterDemo}
                >
                  Explore demo closet
                </button>
              )}
            </div>
          </div>
        </form>

        <p className="auth-foot">
          Credentials never touch a host database. They stay AES-256-GCM encrypted in your browser&apos;s{" "}
          <strong>HttpOnly</strong> cookie and wipe cleanly on sign-out.
        </p>
      </div>
    </section>
  );
}
