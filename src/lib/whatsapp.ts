export const OFFICIAL_WHATSAPP_NUMBER = "916363084245";
export const OFFICIAL_WHATSAPP_DISPLAY = "+91 6363084245";

export type WhatsappContext = {
  guestName?: string;
  phone?: string;
  email?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  addonBeds?: number;
  packageType?: string;
  specialRequests?: string;
};

/**
 * Normalizes a configured WHATSAPP_NUMBER into clean international digits (no '+' or spaces).
 * If blank or invalid, falls back to the official central WhatsApp number unless fallbackToOfficial is false.
 */
export function normalizeWhatsappNumber(
  raw: string | null | undefined,
  fallbackToOfficial = false
): string {
  if (!raw) return fallbackToOfficial ? OFFICIAL_WHATSAPP_NUMBER : "";
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return fallbackToOfficial ? OFFICIAL_WHATSAPP_NUMBER : "";
  }
  return digits;
}

export function buildWhatsappMessage(ctx: WhatsappContext = {}): string {
  const name = ctx.guestName?.trim() || "[Guest Name]";
  const phoneLine = ctx.phone?.trim() ? `\n• Phone / WhatsApp: ${ctx.phone.trim()}` : "";
  const emailLine = ctx.email?.trim() ? `\n• Email: ${ctx.email.trim()}` : "";
  const dates =
    ctx.checkIn && ctx.checkOut
      ? `${ctx.checkIn} to ${ctx.checkOut}`
      : ctx.checkIn
        ? `Check-in: ${ctx.checkIn}`
        : "[Preferred Dates]";
  const guestsLine =
    typeof ctx.guests === "number" && ctx.guests >= 1
      ? `${ctx.guests} guest${ctx.guests > 1 ? "s" : ""}`
      : "[Number of Guests (1-4)]";
  const bedsLine =
    typeof ctx.addonBeds === "number" && ctx.addonBeds > 0
      ? ` (with ${ctx.addonBeds} optional extra sleeping arrangement${ctx.addonBeds > 1 ? "s" : ""})`
      : "";
  const pkg = ctx.packageType?.trim() || "Room Only / Breakfast + One Meal";
  const notes = ctx.specialRequests?.trim()
    ? `\n• Special Requests: ${ctx.specialRequests.trim()}`
    : "\n• Special Requests: None";

  return [
    "Hello The Eden – Beach Homestay (Murdeshwar),",
    "I would like to request current availability and pricing for a stay:",
    "",
    `• Guest Name: ${name}${phoneLine}${emailLine}`,
    `• Dates: ${dates}`,
    `• Guests: ${guestsLine}${bedsLine}`,
    `• Selected Package: ${pkg}${notes}`,
    "",
    "Please share the current price quote and room availability. Thank you!",
  ].join("\n");
}

/**
 * Returns a properly encoded WhatsApp click-to-chat URL.
 * Always targets the configured central WhatsApp number or the official fallback (916363084245).
 * Format: https://wa.me/916363084245?text=ENCODED_MESSAGE
 */
export function buildWhatsappUrl(
  whatsappNumber: string | null | undefined,
  ctx: WhatsappContext = {}
): string {
  const digits =
    normalizeWhatsappNumber(whatsappNumber) || OFFICIAL_WHATSAPP_NUMBER;
  const text = buildWhatsappMessage(ctx);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

