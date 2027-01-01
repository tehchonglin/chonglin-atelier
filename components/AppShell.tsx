"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAtelier } from "@/components/AtelierProvider";
import { AuthGate } from "@/components/AuthGate";
import { AccountSheet } from "@/components/AccountSheet";
import { UploadSheet } from "@/components/UploadSheet";

const NAV_ITEMS = [
  { href: "/", label: "Closet" },
  { href: "/stylist", label: "Stylist" },
  { href: "/saved", label: "Saved" },
  { href: "/audit", label: "Audit" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    authMode,
    masked,
    anySheetOpen,
    openUpload,
    openAccount,
    openAuthGate,
  } = useAtelier();

  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sync = () => {
      const container = navRef.current;
      const pill = pillRef.current;
      if (!container || !pill) return;
      const active = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) return;
      const cr = container.getBoundingClientRect();
      const ar = active.getBoundingClientRect();
      pill.style.width = `${ar.width.toFixed(1)}px`;
      pill.style.transform = `translate3d(${(ar.left - cr.left).toFixed(1)}px, 0, 0)`;
    };
    const raf = requestAnimationFrame(sync);
    window.addEventListener("resize", sync);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
    };
  }, [pathname, authMode]);

  if (authMode === "loading") {
    return <div className="loading-screen">Loading Chonglin Atelier…</div>;
  }

  if (authMode === "unauthenticated") {
    return <AuthGate />;
  }

  const isDemo = authMode === "demo";
  const shortHost = masked?.dbHost?.split(".")[0] || "Connected";

  return (
    <>
      <div className={`shell ${anySheetOpen ? "is-pushed" : ""}`}>
        <header className="topbar">
          <Link href="/" className="wordmark">
            Chonglin Atelier
          </Link>

          <nav ref={navRef} className="top-pill-nav" aria-label="Primary navigation">
            <span ref={pillRef} className="pill-indicator" aria-hidden="true" />
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="top-nav-btn"
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="top-actions">
            <button
              type="button"
              className="account-pill"
              onClick={openAccount}
              aria-label="Account and backend settings"
            >
              <span className={`status-dot ${isDemo ? "is-demo" : ""}`} aria-hidden="true" />
              <span className="account-pill-label">
                {isDemo ? "Demo mode" : shortHost}
              </span>
            </button>
            <button
              type="button"
              className="pa-btn pa-btn-primary"
              onClick={openUpload}
            >
              + Add
            </button>
          </div>
        </header>

        <main className="main">
          {isDemo ? (
            <div className="demo-banner">
              <span>
                <strong>Demo mode</strong> — browsing sample garments locally. Connect your keys to save uploads and run live AI styling.
              </span>
              <button
                type="button"
                className="pa-btn pa-btn-soft"
                style={{ minHeight: 34, padding: "0 14px", fontSize: 12.5 }}
                onClick={openAuthGate}
              >
                Connect your keys
              </button>
            </div>
          ) : null}

          {children}
        </main>
      </div>

      <nav className="mobile-dock" aria-label="Mobile navigation">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <AccountSheet />
      <UploadSheet />
    </>
  );
}
