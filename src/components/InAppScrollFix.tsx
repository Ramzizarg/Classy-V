"use client";

import { useEffect } from "react";
import { isInAppBrowser } from "@/lib/inAppBrowser";

const EDGE = 3;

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
 * Instagram / Facebook webviews eat the first pan that leaves the exact top
 * or bottom. Keep a few pixels of headroom so the first scroll-back always moves.
 */
export function InAppScrollFix() {
  useEffect(() => {
    if (!isInAppBrowser()) return;

    const root = document.documentElement;
    root.classList.add("in-app-browser");

    let touching = false;
    let nudging = false;
    let timer = 0;

    const nudge = () => {
      if (nudging) return;
      if (document.body.style.overflow === "hidden") return;

      const max = maxScroll();
      if (max <= EDGE * 2) return;
      const y = scrollY();

      let next = -1;
      if (y <= EDGE) next = EDGE;
      else if (y >= max - EDGE) next = Math.max(EDGE, max - EDGE);
      if (next < 0 || Math.abs(next - y) < 0.5) return;

      nudging = true;
      setScroll(next);
      requestAnimationFrame(() => {
        nudging = false;
      });
    };

    const later = (ms = 16) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(nudge, ms);
    };

    const onStart = () => {
      touching = true;
      window.clearTimeout(timer);
      /* Pre-nudge before the gesture so the first upward pan from bottom works. */
      nudge();
    };

    const onEnd = () => {
      touching = false;
      later(24);
    };

    const onScroll = () => {
      if (touching || nudging) return;
      later(32);
    };

    document.addEventListener("touchstart", onStart, { passive: true, capture: true });
    document.addEventListener("touchend", onEnd, { passive: true, capture: true });
    document.addEventListener("touchcancel", onEnd, { passive: true, capture: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", nudge);
    window.addEventListener("pageshow", nudge);
    window.addEventListener("orientationchange", () => later(80));
    nudge();

    return () => {
      window.clearTimeout(timer);
      root.classList.remove("in-app-browser");
      document.removeEventListener("touchstart", onStart, true);
      document.removeEventListener("touchend", onEnd, true);
      document.removeEventListener("touchcancel", onEnd, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", nudge);
      window.removeEventListener("pageshow", nudge);
    };
  }, []);

  return null;
}
