"use client";

import React, { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { compressToWebP, type CompressedImage } from "@/lib/image";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  FORMALITIES,
  FORMALITY_LABELS,
} from "@/types/wardrobe";
import { FluidSheet } from "@/components/FluidSheet";
import { useAtelier } from "@/components/AtelierProvider";

export function UploadSheet() {
  const { authMode, uploadOpen, closeUpload, openAuthGate, bumpCloset, showToast } =
    useAtelier();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [compressed, setCompressed] = useState<CompressedImage | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [overrideName, setOverrideName] = useState("");
  const [overrideCat, setOverrideCat] = useState("");
  const [overrideFormality, setOverrideFormality] = useState("");
  const [overrideColor, setOverrideColor] = useState("");

  useEffect(() => {
    return () => {
      if (compressed?.previewUrl) {
        URL.revokeObjectURL(compressed.previewUrl);
      }
    };
  }, [compressed]);

  const resetState = () => {
    if (compressed?.previewUrl) URL.revokeObjectURL(compressed.previewUrl);
    setCompressed(null);
    setOverrideName("");
    setOverrideCat("");
    setOverrideFormality("");
    setOverrideColor("");
    setError(null);
    setDragActive(false);
  };

  const handleClose = () => {
    resetState();
    closeUpload();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }
    setError(null);
    setCompressing(true);
    try {
      if (compressed?.previewUrl) URL.revokeObjectURL(compressed.previewUrl);
      const next = await compressToWebP(file);
      setCompressed(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not compress image.");
    } finally {
      setCompressing(false);
    }
  };

  const handleUpload = async () => {
    if (authMode !== "authenticated") {
      handleClose();
      openAuthGate();
      showToast("Connect your keys to upload to Vercel Blob & Neon");
      return;
    }
    if (!compressed) {
      setError("Pick or drop a garment photograph first.");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", compressed.file);
      if (overrideName.trim()) formData.append("name", overrideName.trim());
      if (overrideCat) formData.append("category", overrideCat);
      if (overrideFormality) formData.append("formality", overrideFormality);
      if (overrideColor.trim()) formData.append("primary_color", overrideColor.trim());

      const res = await fetch("/api/items", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { error?: string; item?: { name: string } };
      if (!res.ok) {
        setError(data.error || "Upload and auto-tagging failed.");
        return;
      }
      bumpCloset();
      showToast(`Added ${data.item?.name || "garment"} to your closet`);
      handleClose();
    } catch {
      setError("Network error during upload.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <FluidSheet
      open={uploadOpen}
      onClose={handleClose}
      ariaLabelledBy="uploadTitle"
      size="sm"
    >
      <div className="sheet-head">
        <h2 id="uploadTitle">Add garment</h2>
        <button
          type="button"
          className="pa-btn pa-btn-soft"
          style={{ minHeight: 34, padding: "0 14px" }}
          onClick={handleClose}
        >
          Close
        </button>
      </div>

      {authMode === "demo" ? (
        <div className="demo-banner" style={{ marginBottom: 0 }}>
          <span>
            <strong>Demo mode</strong> — connect your Vercel Blob, Neon Postgres, and NVIDIA keys to upload real garments.
          </span>
        </div>
      ) : null}

      <div
        className={`dropzone ${dragActive ? "is-drag" : ""}`}
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Upload size={26} aria-hidden="true" />
        <strong>{compressing ? "Compressing to WebP…" : "Drop photo or choose from gallery"}</strong>
        <span className="page-sub">
          Resized client-side to WebP (max 800 px, ~150 KB) before AI Vision auto-tagging.
        </span>
        <div
          style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap", justifyContent: "center" }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="pa-btn pa-btn-soft"
            style={{ minHeight: 34, padding: "0 14px", fontSize: 12.5 }}
            onClick={() => fileInputRef.current?.click()}
          >
            Gallery / Files
          </button>
          <button
            type="button"
            className="pa-btn pa-btn-soft"
            style={{ minHeight: 34, padding: "0 14px", fontSize: 12.5 }}
            onClick={() => cameraInputRef.current?.click()}
          >
            Camera
          </button>
        </div>
      </div>

      {compressed ? (
        <div className="upload-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={compressed.previewUrl} alt="Compressed garment preview" />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <strong style={{ fontSize: 14 }}>Ready to archive</strong>
            <span className="page-sub num" style={{ marginTop: 0 }}>
              {compressed.width} × {compressed.height} px · {compressed.sizeKb} KB WebP
            </span>
          </div>
        </div>
      ) : null}

      <div className="pa-field-row">
        <label className="pa-field">
          <span>Name (optional)</span>
          <input
            type="text"
            placeholder="Auto-tagged if blank"
            value={overrideName}
            onChange={(e) => setOverrideName(e.target.value)}
          />
        </label>
        <label className="pa-field">
          <span>Color (optional)</span>
          <input
            type="text"
            placeholder="e.g. olive"
            value={overrideColor}
            onChange={(e) => setOverrideColor(e.target.value)}
          />
        </label>
      </div>

      <div className="pa-field-row">
        <label className="pa-field">
          <span>Category (optional)</span>
          <select value={overrideCat} onChange={(e) => setOverrideCat(e.target.value)}>
            <option value="">Auto-detect</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </label>
        <label className="pa-field">
          <span>Formality (optional)</span>
          <select value={overrideFormality} onChange={(e) => setOverrideFormality(e.target.value)}>
            <option value="">Auto-detect</option>
            {FORMALITIES.map((f) => (
              <option key={f} value={f}>{FORMALITY_LABELS[f]}</option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <div className="auth-error" role="alert">
          {error}
        </div>
      ) : null}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button type="button" className="pa-btn pa-btn-soft" onClick={handleClose}>
          Cancel
        </button>
        <button
          type="button"
          className="pa-btn pa-btn-primary"
          disabled={uploading || compressing || (authMode === "authenticated" && !compressed)}
          onClick={() => void handleUpload()}
        >
          {uploading
            ? "Uploading & auto-tagging…"
            : authMode === "demo"
              ? "Connect keys to upload"
              : "Upload & auto-tag"}
        </button>
      </div>
    </FluidSheet>
  );
}
