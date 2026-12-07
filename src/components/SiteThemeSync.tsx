"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";
import { applySiteTheme, readSiteTheme } from "@/lib/siteTheme";

/** Applies the saved day or night theme on every storefront route. */
export function SiteThemeSync() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    applySiteTheme(readSiteTheme(), pathname);
  }, [pathname]);

  return null;
}
