"use client";

import { MoonGlyph, SunGlyph } from "@/components/SocialGlyphs";
import { readSiteTheme, setSiteTheme } from "@/lib/siteTheme";

/**
 * Header switch. Day is the standard; the icon shows the mode it switches to.
 * Both glyphs stay in the DOM; CSS shows the mode the button switches to,
 * so the first paint matches on the server and the client.
 */
export function ThemeToggle({
  className = "h-6 w-6",
  labelled = false,
}: {
  className?: string;
  labelled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => setSiteTheme(readSiteTheme() === "day" ? "night" : "day")}
      aria-label={labelled ? undefined : "Switch between day and night mode"}
      title="Switch between day and night mode"
      className={labelled ? "theme-toggle theme-toggle--labelled" : "theme-toggle -m-1 p-1"}
    >
      <span className="theme-toggle__icon theme-toggle__icon--to-day">
        <SunGlyph className={className} />
      </span>
      <span className="theme-toggle__icon theme-toggle__icon--to-night">
        <MoonGlyph className={className} />
      </span>
      {labelled ? (
        <>
          <span className="theme-toggle__word theme-toggle__word--day">Day mode</span>
          <span className="theme-toggle__word theme-toggle__word--night">Night mode</span>
        </>
      ) : null}
    </button>
  );
}
