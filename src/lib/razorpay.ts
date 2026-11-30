import crypto from "node:crypto";

export type RazorpayConfig = {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
};

export function getRazorpayConfig(): RazorpayConfig | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";

  if (!keyId || !keySecret) {
    return null;
  }

  return { keyId, keySecret, webhookSecret };
}

export function isRazorpayConfigured(): boolean {
  return getRazorpayConfig() !== null;
}

export type CreatePaymentLinkParams = {
  amountPaise: number;
  bookingRef: string;
  description: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  callbackUrl: string;
  expireAtUnixSeconds?: number;
  notes?: Record<string, string>;
};

export type RazorpayPaymentLinkResponse = {
  id: string;
  short_url: string;
  status: string;
  amount: number;
  amount_paid?: number;
  currency: string;
  reference_id: string;
};

function buildBasicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export async function createRazorpayPaymentLink(
  params: CreatePaymentLinkParams
): Promise<RazorpayPaymentLinkResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error(
      "Razorpay keys are not configured yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)."
    );
  }

  // Razorpay requires contact in clean international/10-digit string format
  const cleanedPhone = params.customerPhone.replace(/[^\d+]/g, "");
  const formattedContact = cleanedPhone.startsWith("+")
    ? cleanedPhone
    : cleanedPhone.length === 10
      ? `+91${cleanedPhone}`
      : `+${cleanedPhone}`;

  const body: Record<string, unknown> = {
    amount: params.amountPaise,
    currency: "INR",
    accept_partial: false,
    reference_id: params.bookingRef,
    description: params.description.slice(0, 200),
    customer: {
      name: params.customerName.slice(0, 80),
      contact: formattedContact,
      ...(params.customerEmail ? { email: params.customerEmail } : {}),
    },
    notify: {
      sms: false,
      email: Boolean(params.customerEmail),
    },
    reminder_enable: false,
    callback_url: params.callbackUrl,
    callback_method: "get",
    notes: params.notes || {},
  };

  // Razorpay Payment Link `expire_by` must be at least 15 minutes in the future
  if (params.expireAtUnixSeconds) {
    body.expire_by = params.expireAtUnixSeconds;
  }

  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    let msg = "Razorpay rejected Payment Link creation.";
    try {
      const parsed = JSON.parse(text) as { error?: { description?: string } };
      if (parsed.error?.description) {
        msg = `Razorpay Error: ${parsed.error.description}`;
      }
    } catch {
      // Keep generic message
    }
    throw new Error(msg);
  }

  return (await res.json()) as RazorpayPaymentLinkResponse;
}

export async function fetchRazorpayPaymentLink(
  paymentLinkId: string
): Promise<RazorpayPaymentLinkResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg) {
    throw new Error("Razorpay is not configured.");
  }

  const res = await fetch(
    `https://api.razorpay.com/v1/payment_links/${encodeURIComponent(paymentLinkId)}`,
    {
      method: "GET",
      headers: {
        Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(`Could not fetch Razorpay payment link (${res.status}).`);
  }

  return (await res.json()) as RazorpayPaymentLinkResponse;
}

export async function cancelRazorpayPaymentLink(paymentLinkId: string): Promise<void> {
  const cfg = getRazorpayConfig();
  if (!cfg || !paymentLinkId) return;

  try {
    await fetch(
      `https://api.razorpay.com/v1/payment_links/${encodeURIComponent(paymentLinkId)}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: buildBasicAuthHeader(cfg.keyId, cfg.keySecret),
        },
      }
    );
  } catch {
    // Best-effort cancellation of superseded links
  }
}

function timingSafeHexEquals(expectedHex: string, receivedHex: string): boolean {
  const a = Buffer.from(expectedHex.toLowerCase(), "utf8");
  const b = Buffer.from(receivedHex.toLowerCase(), "utf8");
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies official Razorpay Payment Link callback signature using HMAC-SHA256.
 * Payload spec: `${payment_link_id}|${payment_link_reference_id}|${payment_link_status}|${payment_id}`
 */
export function verifyPaymentLinkCallbackSignature(params: {
  razorpay_payment_link_id: string;
  razorpay_payment_link_reference_id: string;
  razorpay_payment_link_status: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): boolean {
  const cfg = getRazorpayConfig();
  if (!cfg) return false;

  const payload = `${params.razorpay_payment_link_id}|${params.razorpay_payment_link_reference_id}|${params.razorpay_payment_link_status}|${params.razorpay_payment_id}`;
  const expected = crypto
    .createHmac("sha256", cfg.keySecret)
    .update(payload)
    .digest("hex");

  return timingSafeHexEquals(expected, params.razorpay_signature);
}

/**
 * Verifies `X-Razorpay-Signature` header sent by Razorpay webhooks against raw request body.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  receivedSignature: string
): boolean {
  const cfg = getRazorpayConfig();
  const secret = cfg?.webhookSecret || "";
  if (!secret || !receivedSignature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  return timingSafeHexEquals(expected, receivedSignature);
}
