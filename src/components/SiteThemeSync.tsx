"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { applySiteTheme } from "@/lib/siteTheme";

/** Keeps the storefront locked to night mode on every route. */
export function SiteThemeSync() {
  const pathname = usePathname();

  useEffect(() => {
    applySiteTheme("night", pathname);
  }, [pathname]);

  return null;
}
