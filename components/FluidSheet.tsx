"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function projectVelocity(velocityPxPerSec: number, decelerationRate = 0.992): number {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

interface FluidSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy: string;
  size?: "sm" | "lg";
  children: React.ReactNode;
}

export function FluidSheet({
  open,
  onClose,
  ariaLabelledBy,
  size = "sm",
  children,
}: FluidSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startY: 0,
    currentY: 0,
    history: [] as { y: number; t: number }[],
  });

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement as HTMLElement | null;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);

    const sheet = sheetRef.current;
    if (sheet) {
      sheet.style.transform = "translate3d(0, 0, 0) scale(1)";
      sheet.style.opacity = "1";
    }

    return () => {
      window.removeEventListener("keydown", handleKey);
      if (openerRef.current && typeof openerRef.current.focus === "function") {
        openerRef.current.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input, select, textarea, a, label")) {
      return;
    }
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      currentY: 0,
      history: [{ y: e.clientY, t: performance.now() }],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const raw = e.clientY - dragRef.current.startY;
    const nextY = raw < 0 ? rubberband(raw, 240, 0.45) : raw;
    dragRef.current.currentY = nextY;
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    const progress = Math.max(0, Math.min(1, 1 - Math.max(0, nextY) / 380));
    if (sheet) {
      sheet.style.transition = "none";
      sheet.style.transform = `translate3d(0, ${nextY.toFixed(1)}px, 0) scale(${(0.96 + 0.04 * progress).toFixed(4)})`;
      sheet.style.opacity = String(Math.max(0, Math.min(1, progress * 1.15)));
    }
    if (backdrop) {
      backdrop.style.opacity = String(progress);
    }
    dragRef.current.history.push({ y: e.clientY, t: performance.now() });
    if (dragRef.current.history.length > 5) dragRef.current.history.shift();
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current.active = false;
    const hist = dragRef.current.history;
    let velocity = 0;
    if (hist.length >= 2) {
      const dt = Math.max(1, hist[hist.length - 1].t - hist[0].t) / 1000;
      velocity = (hist[hist.length - 1].y - hist[0].y) / dt;
    }
    const projected = dragRef.current.currentY + projectVelocity(velocity, 0.992);
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (projected > 135) {
      onClose();
      return;
    }
    if (sheet) {
      sheet.style.transition = "transform 280ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease";
      sheet.style.transform = "translate3d(0, 0, 0) scale(1)";
      sheet.style.opacity = "1";
    }
    if (backdrop) {
      backdrop.style.opacity = "1";
    }
  };

  return createPortal(
    <div
      ref={backdropRef}
      className="pa-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      onClick={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
    >
      <div
        ref={sheetRef}
        className={`pa-sheet ${size === "sm" ? "pa-sheet-sm" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div className="sheet-handle" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  );
}
