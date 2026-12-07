"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { BRAND_LOGO_SRC } from "@/components/BrandMark";
import { SITE } from "@/lib/site";

/** Web-optimized H.264 — keep the heavy .mov out of production. */
export const INTRO_VIDEO_SRC = "/media/classy-v-intro.mp4";
const INTRO_POSTER_SRC = "/media/classy-v-intro-poster.jpg";
/** Graffiti lockup for the center brand moment. */
const INTRO_LOCKUP_SRC = "/brand/classy-v-intro-logo.png";
const STORAGE_KEY = "classyv-intro-seen";
const INTRO_CHANGE = "classyv:intro-change";

declare global {
  interface Window {
    __cvIntroWarm?: HTMLVideoElement;
  }
}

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

function kickPlay(video: HTMLVideoElement) {
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = true;
  const play = video.play();
  if (play && typeof play.catch === "function") {
    play.catch(() => {
      // Autoplay blocked — tap still enters.
    });
  }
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
    }, 280);
  }, [leaving, clearIntroPending]);

  useEffect(() => {
    if (!active) return;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const video = videoRef.current;
    if (!video) {
      return () => {
        document.body.style.removeProperty("overflow");
        document.documentElement.style.removeProperty("overflow");
      };
    }

    /* Reuse the head warm-up buffer when available — skips a second network round-trip. */
    const warm = typeof window !== "undefined" ? window.__cvIntroWarm : undefined;
    if (warm && warm.src && !video.src) {
      try {
        video.src = warm.currentSrc || warm.src;
      } catch {
        video.src = INTRO_VIDEO_SRC;
      }
    } else if (!video.getAttribute("src")) {
      video.src = INTRO_VIDEO_SRC;
    }

    const tryPlay = () => kickPlay(video);
    tryPlay();
    video.addEventListener("loadeddata", tryPlay, { once: true });
    video.addEventListener("canplay", tryPlay, { once: true });

    return () => {
      video.removeEventListener("loadeddata", tryPlay);
      video.removeEventListener("canplay", tryPlay);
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
        if (video?.paused) kickPlay(video);
        enterSite();
      }}
    >
      <video
        ref={videoRef}
        className="site-intro__video"
        poster={INTRO_POSTER_SRC}
        muted
        playsInline
        autoPlay
        loop
        preload="auto"
        disablePictureInPicture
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
          decoding="async"
          fetchPriority="low"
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
          decoding="async"
          fetchPriority="low"
        />
        <span className="site-intro__rule" aria-hidden />
        <span className="site-intro__motto">{SITE.motto.replace(/\.$/, "")}</span>
      </span>

      <span className="site-intro__footer">
        <span className="site-intro__hint">
          <span className="site-intro__hint-ring" aria-hidden />
          Click anywhere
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
