"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { BRAND_LOGO_SRC } from "@/components/BrandMark";
import { SITE } from "@/lib/site";

/** Web-optimized H.264 — keep the heavy .mov out of production. */
export const INTRO_VIDEO_SRC = "/media/classy-v-intro.mp4";
/** Graffiti lockup for the center brand moment. */
const INTRO_LOCKUP_SRC = "/brand/classy-v-intro-logo.png";
const STORAGE_KEY = "classyv-intro-seen";
const INTRO_CHANGE = "classyv:intro-change";

function hasSeenIntro(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen() {
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Private browsing — still dismiss for this mount.
  }
  window.dispatchEvent(new Event(INTRO_CHANGE));
}

function entryIsOk() {
  return document.documentElement.getAttribute("data-entry-ok") === "1";
}

/**
 * Full-screen looping brand intro on home after the entry gate.
 * Click / tap anywhere to enter the site. Muted for autoplay.
 */
function SiteIntroVideoInner() {
  const pathname = usePathname();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [entryOk, setEntryOk] = useState(false);
  const [active, setActive] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const clearIntroPending = useCallback(() => {
    document.documentElement.removeAttribute("data-intro-pending");
  }, []);

  useEffect(() => {
    setMounted(true);
    setEntryOk(entryIsOk());
  }, []);

  useEffect(() => {
    if (entryOk) return;
    const sync = () => {
      if (entryIsOk()) setEntryOk(true);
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
    if (!mounted || !entryOk) return;
    if (pathname !== "/") {
      clearIntroPending();
      return;
    }
    if (hasSeenIntro()) {
      clearIntroPending();
      return;
    }
    document.documentElement.setAttribute("data-intro-pending", "1");
    setActive(true);
  }, [mounted, entryOk, pathname, clearIntroPending]);

  const enterSite = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    markIntroSeen();
    clearIntroPending();
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // ignore
      }
    }
    window.setTimeout(() => {
      setActive(false);
      setLeaving(false);
      document.body.style.removeProperty("overflow");
      document.documentElement.style.removeProperty("overflow");
    }, 480);
  }, [leaving, clearIntroPending]);

  useEffect(() => {
    if (!active) return;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const video = videoRef.current;
    if (video) {
      video.muted = true;
      video.loop = true;
      const play = video.play();
      if (play && typeof play.catch === "function") {
        play.catch(() => {
          // Autoplay blocked — tap still enters; retry play on interaction.
        });
      }
    }

    return () => {
      document.body.style.removeProperty("overflow");
      document.documentElement.style.removeProperty("overflow");
    };
  }, [active]);

  if (!mounted || !active || typeof document === "undefined") return null;

  return createPortal(
    <button
      type="button"
      className={`site-intro${leaving ? " site-intro--leave" : ""}`}
      aria-label={`Enter ${SITE.name}`}
      onClick={() => {
        const video = videoRef.current;
        if (video?.paused) void video.play().catch(() => {});
        enterSite();
      }}
    >
      <video
        ref={videoRef}
        className="site-intro__video"
        src={INTRO_VIDEO_SRC}
        muted
        playsInline
        autoPlay
        loop
        preload="auto"
        aria-hidden
      />
      <span className="site-intro__shade" aria-hidden />

      <span className="site-intro__top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BRAND_LOGO_SRC}
          alt=""
          aria-hidden
          width={600}
          height={385}
          className="site-intro__mark"
          draggable={false}
        />
        <span className="site-intro__aside">
          <span className="site-intro__aside-kicker">Official store</span>
          <span className="site-intro__aside-line">{SITE.tagline}</span>
        </span>
      </span>

      <span className="site-intro__stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={INTRO_LOCKUP_SRC}
          alt=""
          aria-hidden
          width={1200}
          height={630}
          className="site-intro__lockup"
          draggable={false}
        />
        <span className="site-intro__rule" aria-hidden />
        <span className="site-intro__motto">{SITE.motto.replace(/\.$/, "")}</span>
      </span>

      <span className="site-intro__footer">
        <span className="site-intro__hint">
          Tap to enter
          <span className="site-intro__hint-bar" aria-hidden />
        </span>
      </span>
    </button>,
    document.body,
  );
}

export function SiteIntroVideo() {
  return (
    <Suspense fallback={null}>
      <SiteIntroVideoInner />
    </Suspense>
  );
}
