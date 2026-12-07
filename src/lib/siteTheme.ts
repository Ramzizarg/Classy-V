/**
 * Storefront day / night. Day (white) is the standard. Night is opt-in.
 * Day sets `data-theme="day"` so the white palette in globals.css takes over.
 * The back office keeps its own light theme and is left alone.
 *
 * An older build wrote "night" into storage on every visit. That value is
 * ignored until the visitor actually picks a mode.
 */

export type SiteTheme = "night" | "day";

export const SITE_THEME_STORAGE_KEY = "classyv-theme";

const THEME_CHOSEN_KEY = "classyv-theme-chosen";
const THEME_EVENT = "classyv-theme-change";

const BACK_OFFICE = /^\/(dashboard|admin|backoffice)(\/|$)/i;

function isBackOffice(pathname?: string): boolean {
  const path = pathname ?? (typeof location !== "undefined" ? location.pathname : "");
  return BACK_OFFICE.test(path);
}

export function readSiteTheme(): SiteTheme {
  try {
    if (localStorage.getItem(THEME_CHOSEN_KEY) !== "1") return "day";
    return localStorage.getItem(SITE_THEME_STORAGE_KEY) === "night" ? "night" : "day";
  } catch {
    return "day";
  }
}

export function applySiteTheme(theme: SiteTheme = "day", pathname?: string) {
  const root = document.documentElement;
  if (isBackOffice(pathname)) {
    root.removeAttribute("data-theme");
    return;
  }

  const day = theme === "day";
  if (day) root.setAttribute("data-theme", "day");
  else root.removeAttribute("data-theme");

  const color = day ? "#ffffff" : "#000000";
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", color);
  });
}

export function setSiteTheme(theme: SiteTheme) {
  try {
    localStorage.setItem(SITE_THEME_STORAGE_KEY, theme);
    localStorage.setItem(THEME_CHOSEN_KEY, "1");
  } catch {
    /* Private mode: the choice still applies for this page view. */
  }
  applySiteTheme(theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeSiteTheme(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SITE_THEME_STORAGE_KEY) return;
    applySiteTheme(readSiteTheme());
    onChange();
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Apply day before first paint, unless the visitor has chosen night. */
export const SITE_THEME_BOOT_SCRIPT = `(function(){var root=document.documentElement;var p=location.pathname;if(/^\\/(dashboard|admin|backoffice)(\\/|$)/i.test(p)){root.removeAttribute("data-theme");return;}var onProduct=/^\\/collection\\/[^/]+\\/?$/i.test(p);if(onProduct)root.setAttribute("data-product-page","1");else root.removeAttribute("data-product-page");var t="day";try{if(localStorage.getItem("${THEME_CHOSEN_KEY}")==="1"&&localStorage.getItem("${SITE_THEME_STORAGE_KEY}")==="night")t="night";}catch(e){}if(t==="day"){root.setAttribute("data-theme","day");}else{root.removeAttribute("data-theme");}var color=onProduct?"#000000":(t==="day"?"#ffffff":"#000000");var metas=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<metas.length;i++)metas[i].setAttribute("content",color);})();`;
