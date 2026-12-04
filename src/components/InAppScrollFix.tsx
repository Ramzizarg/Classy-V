"use client";

import { useEffect } from "react";
import { isInAppBrowser } from "@/lib/inAppBrowser";

const EDGE = 2;

function scroller() {
  return document.scrollingElement || document.documentElement;
}

function scrollY() {
  const el = scroller();
  return el.scrollTop || window.scrollY || document.body.scrollTop || 0;
}

function maxScroll() {
  const el = scroller();
  return Math.max(0, el.scrollHeight - el.clientHeight);
}

function setScroll(y: number) {
  const next = Math.max(0, y);
  window.scrollTo(0, next);
  document.documentElement.scrollTop = next;
  document.body.scrollTop = next;
}

/**
 * Instagram / Facebook: keep a tiny inset from the exact scroll edges so the
 * first pan off top/bottom isn't eaten — without fighting the scroll every frame.
 */
export function InAppScrollFix() {
  useEffect(() => {
    if (!isInAppBrowser()) return;

    const root = document.documentElement;
    root.classList.add("in-app-browser");

    let nudging = false;

    const nudgeIfAtEdge = () => {
      if (nudging) return;
      if (document.body.style.overflow === "hidden") return;

      const max = maxScroll();
      if (max <= EDGE * 2) return;
      const y = scrollY();

      let next = -1;
      if (y <= 0.5) next = EDGE;
      else if (y >= max - 0.5) next = Math.max(EDGE, max - EDGE);
      if (next < 0 || Math.abs(next - y) < 0.25) return;

      nudging = true;
      setScroll(next);
      requestAnimationFrame(() => {
        nudging = false;
      });
    };

    const onTouchStart = () => {
      nudgeIfAtEdge();
    };

    const onTouchEnd = () => {
      /* One deferred nudge after the gesture — not on every scroll tick. */
      window.setTimeout(nudgeIfAtEdge, 40);
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
    document.addEventListener("touchend", onTouchEnd, { passive: true, capture: true });
    document.addEventListener("touchcancel", onTouchEnd, { passive: true, capture: true });
    window.addEventListener("pageshow", nudgeIfAtEdge);
    nudgeIfAtEdge();

    return () => {
      root.classList.remove("in-app-browser");
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchEnd, true);
      window.removeEventListener("pageshow", nudgeIfAtEdge);
    };
  }, []);

  return null;
}
