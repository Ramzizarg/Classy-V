import type { ReactNode } from "react";
import { BrandMark, BRAND_MARK_FOOTER_SRC } from "@/components/BrandMark";
import { HomeHero } from "@/components/HomeHero";
import { HomeShopRow } from "@/components/HomeShopRow";
import type { Product } from "@/lib/types";

/**
 * Home: fixed lifestyle hero, then a product sheet that scrolls up over it.
 * Fixed (vs sticky) keeps mobile scroll on the compositor — much smoother.
 */
export function HomeLookbook({
  products,
  toolbar,
}: {
  products: Product[];
  toolbar?: ReactNode;
}) {
  return (
    <section className="home-drop-page">
      <div className="home-hero-fixed">
        <HomeHero />
      </div>
      <div className="home-hero-spacer" aria-hidden="true" />

      <div className="home-products">
        {/* Observed by SiteHeader — hides the bar once the sheet reaches it. */}
        <div className="home-header-sentinel" aria-hidden="true" />
        <section className="cv-rail cv-rail--intro-only" aria-label="New collection">
          <div className="cv-rail__intro">
            <BrandMark
              width={160}
              className="cv-rail__logo h-12 w-auto sm:h-14 lg:h-16"
              src={BRAND_MARK_FOOTER_SRC}
            />
            <p className="cv-rail__cap">
              <span>New collection</span>
              <i className="cv-rail__cap-sep" aria-hidden />
              <span className="cv-rail__cap-dim">Streetwear</span>
            </p>
          </div>
        </section>
        <div className="home-products__inner">
          <HomeShopRow products={products} toolbar={toolbar} />
        </div>
      </div>
    </section>
  );
}
