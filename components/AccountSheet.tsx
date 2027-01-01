"use client";

import React, { useState } from "react";
import { FluidSheet } from "@/components/FluidSheet";
import { useAtelier } from "@/components/AtelierProvider";

export function AccountSheet() {
  const {
    authMode,
    authSource,
    masked,
    accountOpen,
    closeAccount,
    openAuthGate,
    signOut,
    showToast,
  } = useAtelier();
  const [initializing, setInitializing] = useState(false);

  const isConnected = authMode === "authenticated" && masked !== null;

  const handleInitSchema = async () => {
    if (!isConnected) {
      showToast("Connect Neon Postgres to initialize schema");
      return;
    }
    setInitializing(true);
    try {
      const res = await fetch("/api/auth/init-schema", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        showToast(data.error || "Schema initialization failed");
      } else {
        showToast("Schema verified: wardrobe_items & saved_outfits ready");
      }
    } catch {
      showToast("Network error while initializing schema");
    } finally {
      setInitializing(false);
    }
  };

  return (
    <FluidSheet
      open={accountOpen}
      onClose={closeAccount}
      ariaLabelledBy="accountTitle"
      size="sm"
    >
      <div className="sheet-head">
        <h2 id="accountTitle">Account &amp; backend</h2>
        <button
          type="button"
          className="pa-btn pa-btn-soft"
          style={{ minHeight: 34, padding: "0 14px" }}
          onClick={closeAccount}
        >
          Close
        </button>
      </div>

      <p className="page-sub" style={{ marginTop: -6 }}>
        {isConnected
          ? authSource === "env"
            ? "Loaded from server environment variables (.env.local / Vercel)."
            : "Your BYOK credentials stay AES-256-GCM encrypted in your HttpOnly session cookie."
          : "Exploring sample garments in Demo mode. Connect your keys to save uploads and run live AI styling."}
      </p>

      <div className="conn-list">
        <div className="conn-card">
          <div className="conn-info">
            <span className="conn-name">Neon Postgres</span>
            <span className="conn-val">{isConnected ? masked.dbHost : "Not connected"}</span>
          </div>
          <span className={`conn-badge ${isConnected ? "" : "is-demo"}`}>
            {isConnected ? "Connected" : "Demo"}
          </span>
        </div>

        <div className="conn-card">
          <div className="conn-info">
            <span className="conn-name">Vercel Blob</span>
            <span className="conn-val">{isConnected ? masked.blobMasked : "Not connected"}</span>
          </div>
          <span className={`conn-badge ${isConnected ? "" : "is-demo"}`}>
            {isConnected ? "Connected" : "Demo"}
          </span>
        </div>

        <div className="conn-card">
          <div className="conn-info">
            <span className="conn-name">
              {isConnected && masked.aiProvider === "gemini"
                ? "Google Gemini"
                : "NVIDIA NIM"}
            </span>
            <span className="conn-val">
              {isConnected
                ? `${masked.nvidiaMasked} · ${masked.visionModel.split("/").pop()}`
                : "Not connected"}
            </span>
          </div>
          <span className={`conn-badge ${isConnected ? "" : "is-demo"}`}>
            {isConnected ? "Connected" : "Demo"}
          </span>
        </div>
      </div>

      <div className="account-actions">
        <div className="account-actions-row">
          <button
            type="button"
            className="pa-btn pa-btn-soft"
            disabled={initializing}
            onClick={handleInitSchema}
          >
            {initializing ? "Initializing…" : "Run DB schema init"}
          </button>
          <button
            type="button"
            className="pa-btn pa-btn-soft"
            onClick={openAuthGate}
          >
            {isConnected ? "Edit keys" : "Connect keys"}
          </button>
        </div>
        {isConnected && authSource === "cookie" ? (
          <button
            type="button"
            className="pa-btn pa-btn-danger-glass"
            onClick={() => void signOut()}
          >
            Sign out &amp; clear session
          </button>
        ) : null}
      </div>
    </FluidSheet>
  );
}
