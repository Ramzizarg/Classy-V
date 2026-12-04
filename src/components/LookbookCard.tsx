"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ProductCountdown } from "@/components/ProductCountdown";
import { QuickAddDrawer } from "@/components/QuickAddDrawer";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/format";
import {
  detectProductImageKindFromImg,
  readCachedProductImageKind,
  type ProductImageKind,
} from "@/lib/productImageKind";
import { getSizeOptionsForProduct, isProductOutOfStock } from "@/lib/productSizesDisplay";
import { effectivePrice, isComingSoon, productHoverImage } from "@/lib/products";
import type { Product } from "@/lib/types";

const SWIPE_PX = 28;
const TAP_PX = 10;

/** Catalog tile: swipe on touch; mobile + opens sizes; desktop hover shows sizes + arrows. */
export function LookbookCard({
  product,
  priority = false,
  removable = false,
}: {
  product: Product;
  priority?: boolean;
  /** Wishlist page: heart becomes a clear × remove control. */
  removable?: boolean;
}) {
  const router = useRouter();
  const { addLine, toggleWishlist, wishlist, hydrated } = useStore();
  const comingSoon = isComingSoon(product);
  const soldOut = !comingSoon && isProductOutOfStock(product);
  const price = effectivePrice(product);
  const onSale = price < product.price;
  const salePct = onSale ? Math.round(((product.price - price) / product.price) * 100) : 0;
  const saved = hydrated && wishlist.includes(product.id);
  const images = product.images.length > 0 ? product.images : ["/images/logo.png"];
  const multi = images.length > 1;
  const href = `/collection/${product.slug}`;
  const sizeOptions = getSizeOptionsForProduct(product);
  const showSizes = !comingSoon && !soldOut && sizeOptions.some((o) => o.available);
  const [active, setActive] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);
  const [dropUrgent, setDropUrgent] = useState(false);
  const closeQuick = useCallback(() => setQuickOpen(false), []);
  /** Packshot = contain; person/lifestyle = cover (fills the cadre). Default cutout avoids flash. */
  const [imageKind, setImageKind] = useState<ProductImageKind>("cutout");
  const touch = useRef<{ x: number; y: number; axis: "none" | "x" | "y" } | null>(null);
  const suppressClick = useRef(false);
  const sizesAttr = "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw";
  const onDropUrgent = useCallback((urgent: boolean) => setDropUrgent(urgent), []);
  const activeSrc = images[active] ?? images[0] ?? "";

  useLayoutEffect(() => {
    setImageKind(readCachedProductImageKind(activeSrc) ?? "cutout");
  }, [activeSrc]);

  const onImageLoad = useCallback(
    (src: string, index: number, event: React.SyntheticEvent<HTMLImageElement>) => {
      const img = event.currentTarget;
      if (!img.naturalWidth) return;
      const kind = detectProductImageKindFromImg(src, img);
      if (index === active) setImageKind(kind);
    },
    [active],
  );

  const goTo = useCallback(
    (index: number) => {
      const len = images.length;
      setActive(((index % len) + len) % len);
    },
    [images.length]
  );

  const openProduct = () => {
    router.push(href);
  };

  const addSizeToCart = (size: string) => {
    addLine({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      unitPrice: price,
      compareAtPrice: onSale ? product.price : null,
      image: images[0] ?? "/images/logo.png",
      hoverImage: productHoverImage(images),
      size,
      colorway: product.colorway,
      quantity: 1,
    });
  };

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
    const dy = t.clientY - start.y;

    if (multi && start.axis === "x" && Math.abs(dx) >= SWIPE_PX) {
      suppressClick.current = true;
      goTo(active + (dx < 0 ? 1 : -1));
      return;
    }

    if (!suppressClick.current && Math.abs(dx) < TAP_PX && Math.abs(dy) < TAP_PX) {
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

  const openQuickAdd = (event: React.SyntheticEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setQuickOpen(true);
  };

  const stepImage = (event: React.MouseEvent, dir: -1 | 1) => {
    event.preventDefault();
    event.stopPropagation();
    goTo(active + dir);
    /* Drop button focus so sizes/arrows don't stay open after the mouse leaves. */
    (event.currentTarget as HTMLButtonElement).blur();
  };

  const isLifestyle = imageKind === "lifestyle";

  return (
    <>
    <article
      className={`lookbook-card${isLifestyle ? " lookbook-card--lifestyle" : " lookbook-card--cutout"}${
        comingSoon ? " lookbook-card--coming-soon" : ""
      }${comingSoon && dropUrgent ? " lookbook-card--drop-urgent" : ""}`}
      data-image-kind={isLifestyle ? "lifestyle" : "cutout"}
      onMouseLeave={(event) => {
        const activeEl = document.activeElement;
        if (activeEl instanceof HTMLElement && event.currentTarget.contains(activeEl)) {
          activeEl.blur();
        }
      }}
    >
      <div className="lookbook-card__frame">
        {multi ? (
          <>
            <button
              type="button"
              className="lookbook-card__nav lookbook-card__nav--prev"
              aria-label="Previous image"
              onClick={(event) => stepImage(event, -1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="lookbook-card__nav lookbook-card__nav--next"
              aria-label="Next image"
              onClick={(event) => stepImage(event, 1)}
            >
              ›
            </button>
          </>
        ) : null}

        <div
          className={`lookbook-card__media${multi ? " lookbook-card__media--swipe" : ""}${
            comingSoon ? " lookbook-card__media--coming-soon" : ""
          }`}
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
            /* Only mount active ±1 so swipe still feels instant without downloading every frame. */
            if (Math.abs(index - active) > 1 && !(priority && index === 0)) return null;
            return (
            <Image
              key={`${src}-${index}`}
              src={src}
              alt={index === active ? product.name : ""}
              aria-hidden={index !== active}
              fill
              sizes={sizesAttr}
              quality={75}
              priority={priority && index === 0}
              loading={priority && index === 0 ? "eager" : "lazy"}
              fetchPriority={priority && index === 0 ? "high" : "auto"}
              decoding="async"
              className={`lookbook-card__img${index === active ? " lookbook-card__img--active" : ""}`}
              draggable={false}
              onLoad={(event) => onImageLoad(src, index, event)}
            />
            );
          })}
        </div>

        <button
          type="button"
          className={`lookbook-card__wish${saved || removable ? " is-on" : ""}`}
          aria-label={removable || saved ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={removable ? true : saved}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            toggleWishlist(product.id, removable ? undefined : {
              image: images[0],
              from: event.currentTarget,
            });
          }}
        >
          <HeartIcon filled={saved || removable} />
        </button>

        {comingSoon ? (
          <span className="lookbook-card__badge lookbook-card__badge--status lookbook-card__badge--coming-soon">
            Coming soon
          </span>
        ) : soldOut ? (
          <span className="lookbook-card__badge lookbook-card__badge--status">Sold out</span>
        ) : salePct >= 5 ? (
          <span className="lookbook-card__badge">{salePct}% Off</span>
        ) : null}

        {showSizes ? (
          <button
            type="button"
            className={`lookbook-card__expand${quickOpen ? " lookbook-card__expand--open" : ""}`}
            aria-expanded={quickOpen}
            aria-label={`Quick add ${product.name}`}
            onClick={openQuickAdd}
          >
            <span aria-hidden="true">+</span>
          </button>
        ) : null}
      </div>

      {/* Desktop hover size row (mobile uses QuickAddDrawer like home). */}
      {showSizes ? (
        <div className="lookbook-card__sizes" aria-label="Available sizes">
          <div className="lookbook-card__sizes-inner">
            {sizeOptions.map((option) => (
              <button
                key={option.label}
                type="button"
                disabled={!option.available}
                className={`lookbook-card__size${option.available ? "" : " lookbook-card__size--gone"}`}
                aria-label={
                  option.available
                    ? `Add ${product.name} size ${option.label} to cart`
                    : `${option.label} unavailable`
                }
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (!option.available) return;
                  addSizeToCart(option.label);
                  (event.currentTarget as HTMLButtonElement).blur();
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {multi ? (
        <div className="lookbook-card__dots" role="tablist" aria-label={`${product.name} images`}>
          {images.map((src, index) => (
            <button
              key={`${src}-dot-${index}`}
              type="button"
              role="tab"
              aria-label={`Show image ${index + 1}`}
              aria-selected={index === active}
              className={`lookbook-card__dot${index === active ? " lookbook-card__dot--active" : ""}`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                goTo(index);
              }}
            />
          ))}
        </div>
      ) : null}

      <Link href={href} className="lookbook-card__copy">
        <h3 className="lookbook-card__title">{product.name}</h3>
        {comingSoon ? (
          <p className="lookbook-card__price lookbook-card__price--soon">Soon</p>
        ) : soldOut ? (
          <p className="lookbook-card__sold-out">Sold out</p>
        ) : (
          <p className="lookbook-card__price">{formatPrice(price)}</p>
        )}
      </Link>

      {comingSoon ? (
        <div className="lookbook-card__drop">
          <ProductCountdown
            endsAt={product.releaseAt}
            variant="card"
            onUrgentChange={onDropUrgent}
          />
        </div>
      ) : null}
    </article>
    <QuickAddDrawer product={quickOpen ? product : null} onClose={closeQuick} />
    </>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7">
      <path d="M12 20s-7-4.35-7-9.2A3.8 3.8 0 0 1 12 7.6a3.8 3.8 0 0 1 7 3.2C19 15.65 12 20 12 20z" />
    </svg>
  );
}
