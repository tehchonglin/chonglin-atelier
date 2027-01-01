"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MaskedSession } from "@/lib/session";

export type AuthMode = "loading" | "authenticated" | "demo" | "unauthenticated";

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface AtelierContextValue {
  authMode: AuthMode;
  authSource: "cookie" | "env" | null;
  masked: MaskedSession | null;
  editingKeys: boolean;
  closetVersion: number;
  uploadOpen: boolean;
  accountOpen: boolean;
  anySheetOpen: boolean;
  setAnySheetOpen: (open: boolean) => void;
  refreshSession: () => Promise<void>;
  setAuthenticated: (masked: MaskedSession, source?: "cookie" | "env") => void;
  enterDemo: () => void;
  openAuthGate: () => void;
  cancelEditKeys: () => void;
  signOut: () => Promise<void>;
  openUpload: () => void;
  closeUpload: () => void;
  openAccount: () => void;
  closeAccount: () => void;
  bumpCloset: () => void;
  showToast: (message: string, actionLabel?: string, onAction?: () => void) => void;
}

const AtelierContext = createContext<AtelierContextValue | null>(null);

export function AtelierProvider({ children }: { children: React.ReactNode }) {
  const [authMode, setAuthMode] = useState<AuthMode>("loading");
  const [authSource, setAuthSource] = useState<"cookie" | "env" | null>(null);
  const [masked, setMasked] = useState<MaskedSession | null>(null);
  const [editingKeys, setEditingKeys] = useState(false);
  const [closetVersion, setClosetVersion] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [anySheetOpen, setAnySheetOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ message, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4200);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) {
        setAuthMode("unauthenticated");
        setMasked(null);
        setAuthSource(null);
        return;
      }
      const data = (await res.json()) as {
        authenticated: boolean;
        source: "cookie" | "env" | null;
        masked: MaskedSession | null;
      };
      if (data.authenticated && data.masked) {
        setAuthMode("authenticated");
        setAuthSource(data.source);
        setMasked(data.masked);
      } else {
        setAuthMode("unauthenticated");
        setAuthSource(null);
        setMasked(null);
      }
    } catch {
      setAuthMode("unauthenticated");
      setAuthSource(null);
      setMasked(null);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setAuthenticated = useCallback(
    (nextMasked: MaskedSession, source: "cookie" | "env" = "cookie") => {
      setMasked(nextMasked);
      setAuthSource(source);
      setEditingKeys(false);
      setAuthMode("authenticated");
      setClosetVersion((v) => v + 1);
    },
    [],
  );

  const enterDemo = useCallback(() => {
    setEditingKeys(false);
    setAuthMode("demo");
    setAuthSource(null);
    setMasked(null);
    showToast("Exploring sample closet in Demo mode");
  }, [showToast]);

  const openAuthGate = useCallback(() => {
    setAccountOpen(false);
    setUploadOpen(false);
    setEditingKeys(authMode === "authenticated" && masked !== null);
    setAuthMode("unauthenticated");
  }, [authMode, masked]);

  const cancelEditKeys = useCallback(() => {
    if (masked) {
      setEditingKeys(false);
      setAuthMode("authenticated");
    }
  }, [masked]);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network error during sign-out cleanup
    }
    setAccountOpen(false);
    setUploadOpen(false);
    setEditingKeys(false);
    setMasked(null);
    setAuthSource(null);
    setAuthMode("unauthenticated");
    setClosetVersion((v) => v + 1);
    showToast("Session cleared — keys wiped from cookie");
  }, [showToast]);

  const bumpCloset = useCallback(() => {
    setClosetVersion((v) => v + 1);
  }, []);

  return (
    <AtelierContext.Provider
      value={{
        authMode,
        authSource,
        masked,
        editingKeys,
        closetVersion,
        uploadOpen,
        accountOpen,
        anySheetOpen: anySheetOpen || uploadOpen || accountOpen,
        setAnySheetOpen,
        refreshSession,
        setAuthenticated,
        enterDemo,
        openAuthGate,
        cancelEditKeys,
        signOut,
        openUpload: () => setUploadOpen(true),
        closeUpload: () => setUploadOpen(false),
        openAccount: () => setAccountOpen(true),
        closeAccount: () => setAccountOpen(false),
        bumpCloset,
        showToast,
      }}
    >
      {children}
      {toast ? (
        <div className="pa-toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction ? (
            <button
              type="button"
              className="pa-toast-btn"
              onClick={() => {
                toast.onAction?.();
                setToast(null);
                if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
              }}
            >
              {toast.actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </AtelierContext.Provider>
  );
}

export function useAtelier() {
  const ctx = useContext(AtelierContext);
  if (!ctx) throw new Error("useAtelier must be used inside AtelierProvider.");
  return ctx;
}
