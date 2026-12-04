"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { QuickAddDrawer } from "@/components/QuickAddDrawer";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/format";
import { effectivePrice, isComingSoon, isSoldOut } from "@/lib/products";
import type { Product } from "@/lib/types";

type Card = { lead: Product; colours: Product[] };

const SWIPE_PX = 28;
const TAP_PX = 10;

/** The catalog has no colour column, so the swatch reads the colour word in the product name. */
const NAMED_COLOURS: [RegExp, string][] = [
  [/\b(white|blanc|cream|ecru)\b/i, "#f4f2ee"],
  [/\b(grey|gray|gris|ash)\b/i, "#9a9a9a"],
  [/\b(purple|violet|plum)\b/i, "#8e3a74"],
  [/\b(navy)\b/i, "#1f2a5a"],
  [/\b(blue|bleu)\b/i, "#2f5fb3"],
  [/\b(green|vert|olive|khaki)\b/i, "#55613a"],
  [/\b(red|rouge)\b/i, "#b3201c"],
  [/\b(brown|marron|chocolate)\b/i, "#5b3a29"],
  [/\b(beige|sand|taupe)\b/i, "#c9b79c"],
  [/\b(pink|rose)\b/i, "#e3a1b4"],
  [/\b(black|noir)\b/i, "#111111"],
];

/** Last colour word wins, so "Violet Tee - Black" reads as black, not purple. */
function swatchColour(product: Product): string {
  const label = `${product.name} ${product.colorway}`;
  let best: { at: number; hex: string } | null = null;
  for (const [pattern, hex] of NAMED_COLOURS) {
    const at = label.search(pattern);
    if (at >= 0 && (!best || at > best.at)) best = { at, hex };
  }
  return best?.hex ?? product.colorHex ?? "#111111";
}

/** One card per colourway; swatches list every colour of the same variant group. */
function buildCards(products: Product[]): Card[] {
  const byGroup = new Map<string, Product[]>();
  for (const product of products) {
    const group = product.variantGroup?.trim();
    if (!group) continue;
    const list = byGroup.get(group);
    if (list) list.push(product);
    else byGroup.set(group, [product]);
  }
  const seen = new Set<string>();
  const cards: Card[] = [];
  for (const product of products) {
    const key = product.slug || String(product.id);
    if (seen.has(key)) continue;
    seen.add(key);
    const group = product.variantGroup?.trim();
    cards.push({ lead: product, colours: (group && byGroup.get(group)) || [product] });
  }
  return cards;
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7">
      <path d="M12 20s-7-4.35-7-9.2A3.8 3.8 0 0 1 12 7.6a3.8 3.8 0 0 1 7 3.2C19 15.65 12 20 12 20z" />
    </svg>
  );
}

/** Same left/right swipe as collection LookbookCard. */
function HomeShopMedia({
  product,
  href,
  priority,
}: {
  product: Product;
  href: string;
  priority?: boolean;
}) {
  const router = useRouter();
  const images = product.images.length > 0 ? product.images : ["/images/logo.png"];
  const multi = images.length > 1;
  const [active, setActive] = useState(0);
  const touch = useRef<{ x: number; y: number; axis: "none" | "x" | "y" } | null>(null);
  const suppressClick = useRef(false);

  const goTo = useCallback(
    (index: number) => {
      const len = images.length;
      setActive(((index % len) + len) % len);
    },
    [images.length],
  );

  const openProduct = () => router.push(href);

  const onTouchStart = (event: React.TouchEvent) => {
    const t = event.touches[0];
    if (!t) return;
    touch.current = { x: t.clientX, y: t.clientY, axis: "none" };
    suppressClick.current = false;
  };

  const onTouchMove = (event: React.TouchEvent) => {
    const start = touch.current;
    const t = event.touches[0];
    if (!start || !t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.axis === "none") {
      if (Math.abs(dx) < TAP_PX && Math.abs(dy) < TAP_PX) return;
      start.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    }

    if (start.axis === "x" && multi) {
      suppressClick.current = true;
    }
  };

  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;

    const t = event.changedTouches[0];
    if (!t) return;

    const dx = t.clientX - start.x;

    if (multi && start.axis === "x" && Math.abs(dx) >= SWIPE_PX) {
      suppressClick.current = true;
      goTo(active + (dx < 0 ? 1 : -1));
      return;
    }

    if (!suppressClick.current && Math.abs(dx) < TAP_PX && Math.abs(t.clientY - start.y) < TAP_PX) {
      suppressClick.current = true;
      openProduct();
    }
  };

  const onTouchCancel = () => {
    touch.current = null;
  };

  const onMediaClick = (event: React.MouseEvent) => {
    if (suppressClick.current) {
      event.preventDefault();
      suppressClick.current = false;
      return;
    }
    openProduct();
  };

  const stepImage = (event: React.MouseEvent, dir: -1 | 1) => {
    event.preventDefault();
    event.stopPropagation();
    goTo(active + dir);
    (event.currentTarget as HTMLButtonElement).blur();
  };

  const comingSoon = isComingSoon(product);
  const soldOut = !comingSoon && isSoldOut(product);

  return (
    <>
      {multi ? (
        <>
          <button
            type="button"
            className="cv-shop__nav cv-shop__nav--prev"
            aria-label="Previous image"
            onClick={(event) => stepImage(event, -1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="cv-shop__nav cv-shop__nav--next"
            aria-label="Next image"
            onClick={(event) => stepImage(event, 1)}
          >
            ›
          </button>
        </>
      ) : null}

      <div
        className={`cv-shop__media${multi ? " cv-shop__media--swipe" : ""}`}
        role="link"
        tabIndex={0}
        aria-label={`View ${product.name}`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchCancel}
        onClick={onMediaClick}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openProduct();
          }
          if (multi && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
            event.preventDefault();
            goTo(active + (event.key === "ArrowRight" ? 1 : -1));
          }
        }}
      >
        {images.map((src, index) => {
          if (Math.abs(index - active) > 1 && !(priority && index === 0)) return null;
          return (
            <Image
              key={`${src}-${index}`}
              src={src}
              alt={index === active ? product.name : ""}
              aria-hidden={index !== active}
              fill
              priority={priority && index === 0}
              sizes="(min-width: 768px) 22vw, 48vw"
              className={`cv-shop__img${index === active ? " cv-shop__img--active" : ""}`}
              draggable={false}
            />
          );
        })}
        {comingSoon ? (
          <span className="cv-shop__badge">Coming soon</span>
        ) : soldOut ? (
          <span className="cv-shop__badge">Sold out</span>
        ) : null}

        {multi ? (
          <div className="cv-shop__dots" role="tablist" aria-label={`${product.name} images`}>
            {images.map((src, index) => (
              <button
                key={`${src}-dot-${index}`}
                type="button"
                role="tab"
                aria-label={`Show image ${index + 1}`}
                aria-selected={index === active}
                className={`cv-shop__dot${index === active ? " cv-shop__dot--active" : ""}`}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  goTo(index);
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}

export function HomeShopRow({
  products,
  toolbar,
}: {
  products: Product[];
  toolbar?: ReactNode;
}) {
  const { toggleWishlist, wishlist, hydrated } = useStore();
  const cards = useMemo(() => buildCards(products), [products]);
  const [quick, setQuick] = useState<Product | null>(null);
  const closeQuick = useCallback(() => setQuick(null), []);

  return (
    <section className="cv-shop" aria-label="Collection">
      <header className="cv-shop__head">
        <h2 className="cv-shop__title">Collection</h2>
        <Link href="/collection" className="cv-shop__all hover-underline">
          View all
        </Link>
      </header>

      {toolbar}

      {cards.length === 0 ? (
        <p className="cv-shop__empty">No products match these filters.</p>
      ) : (
        <ul className="cv-shop__track">
          {cards.map(({ lead, colours }, index) => {
            const comingSoon = isComingSoon(lead);
            const saved = hydrated && wishlist.includes(lead.id);
            const href = `/collection/${lead.slug}`;
            return (
              <li key={lead.slug || `product-${lead.id}-${index}`} className="cv-shop__card">
                <div className="cv-shop__frame">
                  <HomeShopMedia product={lead} href={href} priority={index < 4} />

                  <button
                    type="button"
                    className="cv-shop__plus"
                    aria-label={`Quick add ${lead.name}`}
                    onClick={() => setQuick(lead)}
                  >
                    +
                  </button>

                  <button
                    type="button"
                    className={`cv-shop__save${saved ? " is-on" : ""}`}
                    aria-pressed={saved}
                    aria-label={saved ? `Remove ${lead.name} from wishlist` : `Save ${lead.name} to wishlist`}
                    onClick={(event) =>
                      toggleWishlist(lead.id, {
                        image: lead.images[0],
                        from: event.currentTarget,
                      })
                    }
                  >
                    <HeartIcon filled={saved} />
                  </button>
                </div>

                <Link href={href} className="cv-shop__copy">
                  <span className="cv-shop__row">
                    <span className="cv-shop__name">{lead.name}</span>
                    <span
                      className={`cv-shop__price tabular-nums${
                        comingSoon ? " cv-shop__price--soon" : ""
                      }`}
                    >
                      {comingSoon ? "Soon" : formatPrice(effectivePrice(lead))}
                    </span>
                  </span>
                  {colours.length > 1 ? (
                    <span className="cv-shop__colours">
                      {colours.slice(0, 5).map((c) => (
                        <span
                          key={c.id}
                          className="cv-shop__swatch"
                          style={{ background: swatchColour(c) }}
                          title={c.colorway || c.name}
                        />
                      ))}
                      <span className="cv-shop__count">
                        {colours.length} {colours.length === 1 ? "Colour" : "Colours"}
                      </span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <QuickAddDrawer product={quick} onClose={closeQuick} />
    </section>
  );
}
