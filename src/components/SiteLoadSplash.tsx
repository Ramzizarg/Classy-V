"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/** Logo is on screen until ~64% of the 1500ms splash, then it leaves. */
const SPLASH_MS = 1500;
/** Show the page as the logo starts to leave — no extra black hold. */
const REVEAL_MS = 900;
const REPLAY_EVENT = "classyv:replay-splash";
const ENTRY_KEY = "classyv-entry-gate";
const INTRO_KEY = "classyv-intro-seen";

/** Prefer the brand video intro over the logo splash on a fresh home open. */
function introPendingThisSession() {
  try {
    return sessionStorage.getItem(INTRO_KEY) !== "1";
  } catch {
    return false;
  }
}

function setSplashLock(on: boolean) {
  const html = document.documentElement;
  if (on) html.setAttribute("data-splash-on", "1");
  else html.removeAttribute("data-splash-on");
}

function setSplashReveal(on: boolean) {
  const html = document.documentElement;
  if (on) html.setAttribute("data-splash-reveal", "1");
  else html.removeAttribute("data-splash-reveal");
}

/** Pin the splash to the visible viewport so the logo stays dead-center. */
function fitSplashCover() {
  const vv = window.visualViewport;
  const viewH = Math.round(vv?.height || window.innerHeight || document.documentElement.clientHeight || 0);
  const offset = Math.round(vv?.offsetTop || 0);
  const html = document.documentElement;
  html.style.setProperty("--splash-top", `${Math.max(0, offset)}px`);
  html.style.setProperty("--splash-h", `${Math.max(viewH, 1)}px`);
  html.style.removeProperty("--splash-cover-h");
  html.style.removeProperty("--splash-mark-y");
}

function releaseScroll() {
  document.body.style.removeProperty("overflow");
  document.body.style.removeProperty("touch-action");
  document.documentElement.style.removeProperty("overflow");
}

function clearBootSplash() {
  document.documentElement.removeAttribute("data-boot-splash");
  document.documentElement.removeAttribute("data-splash-on");
  document.documentElement.removeAttribute("data-splash-reveal");
  document.documentElement.style.removeProperty("--splash-cover-h");
  document.documentElement.style.removeProperty("--splash-mark-y");
  document.documentElement.style.removeProperty("--splash-top");
  document.documentElement.style.removeProperty("--splash-h");
  const boot = document.getElementById("boot-splash");
  if (boot?.getAttribute("data-source") === "boot") boot.remove();
  releaseScroll();
}

/**
 * Home only. Ad and shared links land on product / collection URLs, and those must
 * paint immediately — a branded hold there delays the buy button and LCP.
 */
function shouldShowSplash(pathname: string) {
  return pathname === "/";
}

/** Call from logo clicks on home — replays the splash without navigating. */
export function replaySplash() {
  window.dispatchEvent(new Event(REPLAY_EVENT));
}

function SiteLoadSplashInner() {
  const pathname = usePathname();
  const allowed = shouldShowSplash(pathname);

  const [ready, setReady] = useState(false);
  const [entryOk, setEntryOk] = useState(false);
  const [playId, setPlayId] = useState(0);
  const [visible, setVisible] = useState(false);
  const [locking, setLocking] = useState(false);

  const bootPlayed = useRef(false);
  /** First visit: skip splash once the entry gate (yes/no) just finished. */
  const skipBootAfterGate = useRef(false);
  const splashActive = useRef(false);
  const hideTimer = useRef<number | null>(null);
  const revealTimer = useRef<number | null>(null);

  const clearTimers = () => {
    if (hideTimer.current != null) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
    if (revealTimer.current != null) {
      window.clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }
  };

  const finishSplash = () => {
    splashActive.current = false;
    setVisible(false);
    setLocking(false);
    setSplashLock(false);
    setSplashReveal(false);
    clearBootSplash();
    hideTimer.current = null;
    revealTimer.current = null;
  };

  const startTimers = () => {
    clearTimers();
    setSplashReveal(false);
    setLocking(true);
    revealTimer.current = window.setTimeout(() => {
      setSplashReveal(true);
      revealTimer.current = null;
    }, REVEAL_MS);
    hideTimer.current = window.setTimeout(finishSplash, SPLASH_MS);
  };

  const beginSplash = () => {
    clearBootSplash();
    splashActive.current = true;
    setSplashLock(true);
    setPlayId((id) => id + 1);
    setVisible(true);
    fitSplashCover();
    startTimers();
  };

  useEffect(() => {
    let alreadyPassed = false;
    try {
      const saved = localStorage.getItem(ENTRY_KEY);
      alreadyPassed = saved === "yes" || sessionStorage.getItem(ENTRY_KEY) === "yes";
    } catch {
      alreadyPassed = false;
    }
    if (document.documentElement.getAttribute("data-entry-ok") === "1") {
      alreadyPassed = true;
    }
    /* Gate still ahead — after Yes/No, don't play the boot splash. */
    if (!alreadyPassed) {
      skipBootAfterGate.current = true;
    }
    setEntryOk(alreadyPassed);
    setReady(true);
  }, []);

  useEffect(() => {
    if (entryOk) return;
    const sync = () => {
      if (document.documentElement.getAttribute("data-entry-ok") === "1") {
        setEntryOk(true);
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-entry-ok"],
    });
    return () => observer.disconnect();
  }, [entryOk]);

  useEffect(() => {
    const handle = () => {
      setEntryOk(true);
      if (window.location.pathname === "/") {
        beginSplash();
      }
    };
    window.addEventListener(REPLAY_EVENT, handle);
    return () => window.removeEventListener(REPLAY_EVENT, handle);
  }, []);

  /* Boot / hard reload only — never block in-app navigation. */
  useLayoutEffect(() => {
    if (!ready || !entryOk) return;

    if (!allowed) {
      // Landing elsewhere counts as the boot: a later client navigation home must not replay it.
      bootPlayed.current = true;
      clearTimers();
      finishSplash();
      return;
    }

    if (bootPlayed.current) return;
    bootPlayed.current = true;

    if (skipBootAfterGate.current) {
      skipBootAfterGate.current = false;
      setSplashLock(false);
      setSplashReveal(false);
      clearBootSplash();
      return;
    }

    /* Video intro owns the first home open this session — don't stack logo splash. */
    if (introPendingThisSession()) {
      setSplashLock(false);
      setSplashReveal(false);
      clearBootSplash();
      return;
    }

    fitSplashCover();

    /* Refresh / return visit: native boot splash already covering — don't restart. */
    if (document.documentElement.getAttribute("data-boot-splash") === "1") {
      splashActive.current = true;
      startTimers();
      return;
    }

    beginSplash();
  }, [ready, entryOk, allowed]);

  useEffect(
    () => () => {
      clearTimers();
      setSplashLock(false);
      setSplashReveal(false);
      releaseScroll();
    },
    [],
  );

  useEffect(() => {
    if (!locking) {
      releaseScroll();
      return;
    }

    fitSplashCover();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", fitSplashCover);
    vv?.addEventListener("scroll", fitSplashCover);
    window.addEventListener("resize", fitSplashCover);
    document.body.style.overflow = "hidden";

    return () => {
      releaseScroll();
      vv?.removeEventListener("resize", fitSplashCover);
      vv?.removeEventListener("scroll", fitSplashCover);
      window.removeEventListener("resize", fitSplashCover);
    };
  }, [locking]);

  if (!visible) return null;

  return (
    <div key={playId} className="splash" aria-hidden>
      {/* Empty mark: logo comes from CSS background only (same as #boot-splash).
          An <img> here doubled the mark because critical CSS also paints the PNG. */}
      <span className="splash-mark" />
    </div>
  );
}

export function SiteLoadSplash() {
  return (
    <Suspense fallback={null}>
      <SiteLoadSplashInner />
    </Suspense>
  );
}
