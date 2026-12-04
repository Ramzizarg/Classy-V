/**
 * Storefront is locked to night mode. The back office keeps its own light theme.
 */

export type SiteTheme = "night" | "day";

export const SITE_THEME_STORAGE_KEY = "classyv-theme";

const THEME_EVENT = "classyv-theme-change";

/** Storefront is always night. */
export function readSiteTheme(): SiteTheme {
  return "night";
}

export function applySiteTheme(_theme: SiteTheme = "night", _pathname?: string) {
  document.documentElement.removeAttribute("data-theme");
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", "#000000"));
}

export function setSiteTheme(_theme: SiteTheme) {
  try {
    localStorage.setItem(SITE_THEME_STORAGE_KEY, "night");
  } catch {
    /* Private mode: the choice still applies for this page view. */
  }
  applySiteTheme("night");
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeSiteTheme(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SITE_THEME_STORAGE_KEY) return;
    applySiteTheme("night");
    onChange();
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Night only — strip any leftover day attribute before first paint. */
export const SITE_THEME_BOOT_SCRIPT = `(function(){var root=document.documentElement;root.removeAttribute("data-theme");try{localStorage.setItem("${SITE_THEME_STORAGE_KEY}","night");}catch(e){}})();`;
