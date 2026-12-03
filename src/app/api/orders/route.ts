import { NextResponse, after } from "next/server";
import { isValidPhone, normalizePhoneInput, PHONE_ERROR } from "@/lib/phoneValidation";
import { isCartLine, shippingCost } from "@/lib/cart";
import { sendOrderEmails } from "@/lib/sendOrderEmails";
import { applyCoupon } from "@/lib/coupons.server";
import { priceCart } from "@/lib/pricing.server";
import { allowRequest, clientIp } from "@/lib/rateLimit.server";
import { buildOrderReference, saveOrder } from "@/lib/store.server";
import { getShippingRate } from "@/lib/shipping.server";
import { sendMetaPurchase } from "@/lib/metaCapi.server";
import { metaPurchaseEventId } from "@/lib/metaPixel";
import { matchDelegation, matchGovernorate } from "@/lib/xdeliveryLocations";
import type { CartLine, Order, OrderCustomer } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type Payload = {
  customer?: Partial<OrderCustomer>;
  lines?: unknown;
  couponCode?: string;
  /** Client-visible bag subtotal before shipping/discount — used to surface price changes. */
  expectedSubtotal?: number;
};

const REQUIRED_FIELDS: (keyof OrderCustomer)[] = ["fullName", "phone", "address", "governorate", "city"];

export async function POST(request: Request) {
  if (!allowRequest(`orders:${clientIp(request)}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many orders from this connection. Try again shortly." }, { status: 429 });
  }

  let payload: Payload;
  try {
    payload = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const customer = payload.customer ?? {};
  const missing = REQUIRED_FIELDS.filter((field) => !customer[field]?.toString().trim());
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Missing required fields: ${missing.join(", ")}.` },
      { status: 400 }
    );
  }

  const phone = normalizePhoneInput(customer.phone!.toString());
  const phone2Raw = normalizePhoneInput(customer.phone2?.toString() ?? "");
  const phone2 = phone2Raw || undefined;
  if (!isValidPhone(phone)) {
    return NextResponse.json({ error: PHONE_ERROR }, { status: 400 });
  }
  if (phone2 && !isValidPhone(phone2)) {
    return NextResponse.json({ error: `Second phone: ${PHONE_ERROR}` }, { status: 400 });
  }

  const email = customer.email?.toString().trim().toLowerCase() ?? "";
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const governorateName = matchGovernorate(customer.governorate!.trim());
  if (!governorateName) {
    return NextResponse.json({ error: "Choose a delivery governorate." }, { status: 400 });
  }
  const city = matchDelegation(governorateName, customer.city?.trim() ?? "") ?? "";
  if (!city) {
    return NextResponse.json({ error: "Choose a delivery delegation." }, { status: 400 });
  }

  const requested = (Array.isArray(payload.lines) ? payload.lines : []).filter(isCartLine);
  if (requested.length === 0) {
    return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
  }

  /** Re-price server side so a tampered client cannot set its own totals. */
  const priced = await priceCart(requested);
  if (!priced.ok) {
    return NextResponse.json({ error: priced.error }, { status: priced.status });
  }

  const { lines: pricedLines, subtotal, progressivePrice } = priced;

  const expectedRaw = payload.expectedSubtotal;
  if (typeof expectedRaw === "number" && Number.isFinite(expectedRaw)) {
    const expected = Math.round(expectedRaw * 100) / 100;
    const server = Math.round(subtotal * 100) / 100;
    if (Math.abs(expected - server) >= 0.01) {
      return NextResponse.json(
        {
          error:
            progressivePrice != null
              ? `The hoodie price updated to ${progressivePrice.toFixed(2)} DT. Review the new total before placing your order.`
              : "Bag prices changed while you were checking out. Review the new total before placing your order.",
          code: "PRICE_CHANGED",
          lines: pricedLines,
          subtotal,
          progressivePrice,
        },
        { status: 409 },
      );
    }
  }

  const shipping = shippingCost(subtotal, await getShippingRate());

  // A code that went stale between preview and submit is dropped rather than
  // failing the order; the customer sees the corrected total on the confirmation.
  let discount = 0;
  let couponCode: string | null = null;
  if (payload.couponCode?.trim()) {
    const outcome = await applyCoupon(payload.couponCode, pricedLines);
    if (outcome.ok) {
      discount = outcome.coupon.discount;
      couponCode = outcome.coupon.code;
    }
  }

  const total = Math.max(0, subtotal + shipping - discount);

  const saved = await saveOrder({
    reference: buildOrderReference(),
    createdAt: new Date().toISOString(),
    customer: {
      fullName: customer.fullName!.trim(),
      email: email || undefined,
      phone,
      phone2,
      address: customer.address!.trim(),
      governorate: governorateName,
      city,
      country: "Tunisia",
      note: customer.note?.toString().trim() || undefined,
    },
    lines: pricedLines,
    subtotal,
    shipping,
    discount,
    couponCode,
    total,
    paymentMethod: "cash-on-delivery",
    status: "pending",
  });
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.status });
  }
  const { order } = saved;
  if (saved.duplicate) {
    return NextResponse.json(
      { reference: order.reference, total: order.total, eventId: metaPurchaseEventId(order.reference) },
      { status: 200 }
    );
  }

  // The order is committed; tracking and emails must not hold the shopper's spinner on a slow network.
  after(async () => {
    await notifyOrder(request, order, pricedLines);
  });

  return NextResponse.json(
    { reference: order.reference, total: order.total, eventId: metaPurchaseEventId(order.reference) },
    { status: 201 }
  );
}

async function notifyOrder(request: Request, order: Order, pricedLines: CartLine[]) {
  try {
    await sendMetaPurchase({
      request,
      reference: order.reference,
      total: order.total,
      lines: pricedLines,
      customer: {
        email: order.customer.email,
        phone: order.customer.phone,
        fullName: order.customer.fullName,
        city: order.customer.city,
        governorate: order.customer.governorate,
      },
    });
  } catch (err) {
    console.error("[orders] meta capi threw", err);
  }

  try {
    const emailResult = await sendOrderEmails({
      orderId: order.id,
      reference: order.reference,
      createdAt: order.createdAt,
      to: order.customer.email ?? "",
      fullName: order.customer.fullName,
      phone: order.customer.phone,
      address: order.customer.address,
      city: order.customer.city ?? "",
      governorate: order.customer.governorate,
      items: order.lines.map((line) => ({
        product_name: line.name,
        quantity: line.quantity,
        price: line.unitPrice,
        size: line.size || null,
        color: line.colorway || null,
        image_url: line.image || null,
      })),
      subtotal: order.subtotal,
      shipping: order.shipping,
      discount: order.discount,
      total: order.total,
    });
    if (emailResult.error) {
      console.error("[orders] email warning", {
        reference: order.reference,
        error: emailResult.error,
        adminError: emailResult.adminError,
        clientError: emailResult.clientError,
      });
    }
  } catch (err) {
    console.error("[orders] email threw", err);
  }
}
