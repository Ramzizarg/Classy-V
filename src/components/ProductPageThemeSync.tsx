"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";

const PRODUCT_PATH = /^\/collection\/[^/]+\/?$/i;

/**
 * Product pages stay black even when the storefront is in day mode.
 * Marks the document so CSS / theme-color can keep the night canvas.
 */
export function ProductPageThemeSync() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const onProduct = PRODUCT_PATH.test(pathname);
    const root = document.documentElement;

    if (onProduct) {
      root.setAttribute("data-product-page", "1");
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute("content", "#000000");
      });
    } else {
      root.removeAttribute("data-product-page");
    }

    return () => {
      root.removeAttribute("data-product-page");
    };
  }, [pathname]);

  return null;
}
