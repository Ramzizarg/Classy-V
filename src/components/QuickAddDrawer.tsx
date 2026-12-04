"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/format";
import { effectivePrice, isComingSoon, isSoldOut, productHoverImage } from "@/lib/products";
import { sortSizeStocks } from "@/lib/productSizesDisplay";
import type { Product } from "@/lib/types";

const CLOSE_MS = 320;

/**
 * Modal quick-add: page scroll is locked. User picks a size or closes the sheet.
 * Portalled to <body> so home transforms cannot trap `position: fixed`.
 */
export function QuickAddDrawer({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { addLine } = useStore();
  const titleId = useId();
  const [size, setSize] = useState<string | null>(null);
  const [active, setActive] = useState<Product | null>(null);
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const grab = useRef<{ y: number; dy: number } | null>(null);
  const closeTimer = useRef<number | null>(null);
  const closingRef = useRef(false);
  const scrollLock = useRef<{ y: number; body: string; html: string } | null>(null);

  const unlockPage = useCallback(() => {
    const lock = scrollLock.current;
    if (!lock) return;
    scrollLock.current = null;
    document.documentElement.style.cssText = lock.html;
    document.body.style.cssText = lock.body;
    document.documentElement.classList.remove("quick-add-open");
    window.scrollTo(0, lock.y);
  }, []);

  const lockPage = useCallback(() => {
    if (scrollLock.current) return;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    scrollLock.current = {
      y,
      body: document.body.style.cssText,
      html: document.documentElement.style.cssText,
    };
    document.documentElement.classList.add("quick-add-open");
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${y}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }, []);

  const finishClose = useCallback(() => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    closingRef.current = false;
    setClosing(false);
    setActive(null);
    setSize(null);
    unlockPage();
    onClose();
  }, [onClose, unlockPage]);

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
      unlockPage();
    };
  }, [unlockPage]);

  /** Mobile sheet: drag the handle down to dismiss. */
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

    lockPage();
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    /** Block page scroll; allow scrolling only inside the sheet when it overflows. */
    const allowInsidePanel = (target: EventTarget | null) => {
      const panel = panelRef.current;
      return Boolean(panel && target instanceof Node && panel.contains(target));
    };

    const onWheel = (event: WheelEvent) => {
      if (allowInsidePanel(event.target)) return;
      event.preventDefault();
    };

    const onTouchMove = (event: TouchEvent) => {
      if (allowInsidePanel(event.target)) {
        const panel = panelRef.current;
        if (!panel) return;
        const canScroll = panel.scrollHeight > panel.clientHeight + 1;
        if (canScroll) return;
      }
      event.preventDefault();
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [active, closing, lockPage, requestClose]);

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
      aria-labelledby={titleId}
      aria-hidden={closing}
    >
      <button
        type="button"
        className="quick-add__backdrop"
        aria-label="Close quick add"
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
            priority
          />
        </div>

        <div className="quick-add__body">
          <Link
            href={`/collection/${active.slug}`}
            className="quick-add__name"
            onClick={requestClose}
            id={titleId}
          >
            <span className="quick-add__title">{active.name}</span>
            <span
              className={`quick-add__price tabular-nums${
                comingSoon ? " quick-add__price--soon" : soldOut ? " quick-add__price--sold" : ""
              }`}
            >
              {comingSoon ? "Soon" : soldOut ? "Sold out" : formatPrice(price)}
            </span>
          </Link>
          <p className="quick-add__label">Select size</p>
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
