/** Tunisian mobile/landline local length — never store country code in the DB. */
export const PHONE_DIGITS = 8;

/**
 * Strip +216 / 216 / 00216 / leading 0 and keep at most 8 local digits.
 * Backend and dashboards always see `22123456`, never `+216…`.
 */
export function toLocalTunisianDigits(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("216") && digits.length > 8) digits = digits.slice(3);
  if (digits.length === 9 && digits.startsWith("0")) digits = digits.slice(1);

  return digits.slice(0, PHONE_DIGITS);
}

/** Live input helper — digits only, max 8, country code stripped if pasted. */
export function normalizePhoneInput(input: string): string {
  return toLocalTunisianDigits(input);
}

export function isValidPhone(input: string): boolean {
  return toLocalTunisianDigits(input).length === PHONE_DIGITS;
}

/** Display helper for admin UI — always 8 digits when the value is Tunisian. */
export function displayPhone(raw: string | null | undefined): string {
  const local = toLocalTunisianDigits(raw ?? "");
  if (local.length === PHONE_DIGITS) return local;
  return (raw ?? "").trim();
}

/** `tel:` href for click-to-call. Local 8-digit numbers dial as +216. */
export function telHref(raw: string | null | undefined): string {
  const local = toLocalTunisianDigits(raw ?? "");
  if (local.length === PHONE_DIGITS) return `tel:+216${local}`;

  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const hadPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (hadPlus) return `tel:+${digits}`;
  if (digits.startsWith("00") && digits.length >= 12) return `tel:+${digits.slice(2)}`;
  return `tel:${digits}`;
}

export const PHONE_ERROR = `Enter an 8-digit phone number, e.g. 22 123 456.`;

/** @deprecated Use PHONE_DIGITS — kept for any older imports. */
export const PHONE_MIN_DIGITS = PHONE_DIGITS;
/** @deprecated Use PHONE_DIGITS — kept for any older imports. */
export const PHONE_MAX_DIGITS = PHONE_DIGITS;
