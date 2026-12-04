"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/format";
import { effectivePrice, isComingSoon, isSoldOut, productHoverImage } from "@/lib/products";
import { sortSizeStocks } from "@/lib/productSizesDisplay";
import type { Product } from "@/lib/types";

const CLOSE_MS = 320;

/**
 * Side panel to pick a size and add to cart without leaving the page.
 * Portalled to <body>: the home sheet is transformed, which would trap `position: fixed`.
 */
export function QuickAddDrawer({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { addLine } = useStore();
  const [size, setSize] = useState<string | null>(null);
  const [active, setActive] = useState<Product | null>(null);
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const grab = useRef<{ y: number; dy: number } | null>(null);
  const closeTimer = useRef<number | null>(null);
  const closingRef = useRef(false);

  const finishClose = useCallback(() => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    closingRef.current = false;
    setClosing(false);
    setActive(null);
    setSize(null);
    onClose();
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (closingRef.current || !active) return;
    closingRef.current = true;
    setClosing(true);
    const panel = panelRef.current;
    if (panel) panel.style.transform = "";
    closeTimer.current = window.setTimeout(finishClose, CLOSE_MS);
  }, [active, finishClose]);

  useEffect(() => {
    if (product) {
      if (closeTimer.current) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      closingRef.current = false;
      setClosing(false);
      setActive(product);
      setSize(null);
      return;
    }
    if (active && !closingRef.current) {
      requestClose();
    }
  }, [product, active, requestClose]);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  /** Mobile sheet: drag the handle down to dismiss, like a native bottom sheet. */
  const onGrabDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (closingRef.current) return;
    grab.current = { y: event.clientY, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    panelRef.current?.classList.add("is-dragging");
  };
  const onGrabMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!grab.current || !panelRef.current || closingRef.current) return;
    grab.current.dy = Math.max(0, event.clientY - grab.current.y);
    panelRef.current.style.transform = `translateY(${grab.current.dy}px)`;
  };
  const onGrabEnd = () => {
    const panel = panelRef.current;
    const dy = grab.current?.dy ?? 0;
    grab.current = null;
    if (!panel) return;
    panel.classList.remove("is-dragging");
    if (dy > 110) {
      panel.style.transform = `translateY(${Math.max(dy, panel.offsetHeight)}px)`;
      requestClose();
      return;
    }
    panel.style.transform = "";
  };

  useEffect(() => {
    if (!active || closing) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };

    /** Scroll down dismisses; scroll up does nothing. Touches inside the sheet stay put. */
    const touchOnSheet = (target: EventTarget | null) => {
      const panel = panelRef.current;
      return Boolean(panel && target instanceof Node && panel.contains(target));
    };

    const onWheel = (event: WheelEvent) => {
      if (event.deltaY > 10) requestClose();
    };

    let touchY = 0;
    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (touchOnSheet(event.target)) return;
      const y = event.touches[0]?.clientY ?? touchY;
      // Finger moves up → page would scroll down → close the sheet.
      if (touchY - y > 28) requestClose();
    };

    const startScroll = window.scrollY;
    const onScroll = () => {
      if (window.scrollY > startScroll + 12) requestClose();
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [active, closing, requestClose]);

  if (!active || typeof document === "undefined") return null;

  const comingSoon = isComingSoon(active);
  const soldOut = !comingSoon && isSoldOut(active);
  const price = effectivePrice(active);
  const onSale = price < active.price;
  const locked = comingSoon || soldOut;

  const addToCart = () => {
    if (!size || locked || closing) return;
    addLine({
      productId: active.id,
      slug: active.slug,
      name: active.name,
      unitPrice: price,
      compareAtPrice: onSale ? active.price : null,
      image: active.images[0],
      hoverImage: productHoverImage(active.images),
      size,
      colorway: active.colorway,
      quantity: 1,
    });
    requestClose();
  };

  return createPortal(
    <div
      className={`quick-add${closing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Add ${active.name} to cart`}
      aria-hidden={closing}
    >
      <button
        type="button"
        className="quick-add__backdrop"
        aria-label="Close"
        tabIndex={-1}
        onClick={requestClose}
      />
      <aside ref={panelRef} className="quick-add__panel">
        <div
          className="quick-add__grab"
          aria-hidden
          onPointerDown={onGrabDown}
          onPointerMove={onGrabMove}
          onPointerUp={onGrabEnd}
          onPointerCancel={onGrabEnd}
        >
          <span className="quick-add__handle" />
        </div>
        <div className="quick-add__media">
          <button
            ref={closeRef}
            type="button"
            className="quick-add__close"
            aria-label="Close"
            onClick={requestClose}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
              <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <Image
            src={active.images[0]}
            alt={active.name}
            fill
            sizes="(min-width: 768px) 520px, 100vw"
            className="quick-add__img"
          />
        </div>

        <div className="quick-add__body">
          <Link href={`/collection/${active.slug}`} className="quick-add__name" onClick={requestClose}>
            <span className="quick-add__title">{active.name}</span>
            <span
              className={`quick-add__price tabular-nums${
                comingSoon ? " quick-add__price--soon" : soldOut ? " quick-add__price--sold" : ""
              }`}
            >
              {comingSoon ? "Soon" : soldOut ? "Sold out" : formatPrice(price)}
            </span>
          </Link>
          <p className="quick-add__label">Size</p>
          <div className="quick-add__sizes" role="radiogroup" aria-label="Size">
            {sortSizeStocks(active.sizes).map((entry) => {
              const out = entry.stock < 1;
              return (
                <button
                  key={entry.size}
                  type="button"
                  role="radio"
                  aria-checked={size === entry.size}
                  disabled={out || locked || closing}
                  className={`quick-add__size${size === entry.size ? " is-on" : ""}${out ? " is-out" : ""}`}
                  onClick={() => setSize(entry.size)}
                >
                  {entry.size}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="quick-add__cta"
            disabled={locked || !size || closing}
            onClick={addToCart}
          >
            {comingSoon ? (
              "Coming soon"
            ) : soldOut ? (
              "Sold out"
            ) : (
              <>
                <span>{size ? "Add to cart" : "Select a size"}</span>
                <span className="tabular-nums">{formatPrice(price)}</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
