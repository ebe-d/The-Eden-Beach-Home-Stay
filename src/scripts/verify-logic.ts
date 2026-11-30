import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  createSessionToken,
  hashPasswordScrypt,
  isValidScryptHash,
  shouldUseSecureCookie,
  verifyAdminCredentials,
  verifyPasswordScrypt,
  verifySessionToken,
} from "../lib/auth";
import { generateCouponCodeCandidate, normalizeCouponCode } from "../lib/coupons";
import { serializeEnquiriesCsv } from "../lib/csv";
import { calculateStayPricing } from "../lib/pricing";
import {
  verifyPaymentLinkCallbackSignature,
  verifyRazorpayWebhookSignature,
} from "../lib/razorpay";
import {
  enquiryCreateSchema,
  getTodayIsoDate,
  staysOverlapBlock,
} from "../lib/validation";
import {
  buildWhatsappMessage,
  buildWhatsappUrl,
  normalizeWhatsappNumber,
} from "../lib/whatsapp";

function run() {
  // 1. Central WHATSAPP_NUMBER default & fallback behavior
  assert.equal(normalizeWhatsappNumber(""), "");
  assert.equal(normalizeWhatsappNumber("   "), "");
  assert.equal(normalizeWhatsappNumber("", true), "916363084245");
  assert.equal(
    buildWhatsappUrl("", { guestName: "Asha" }).startsWith(
      "https://wa.me/916363084245?text="
    ),
    true
  );

  // 2. Valid WHATSAPP_NUMBER encoding
  const url = buildWhatsappUrl("+91 63630-84245", {
    guestName: "Rohan & Priya",
    phone: "+91 6363084245",
    checkIn: "2026-12-20",
    checkOut: "2026-12-22",
    guests: 3,
    addonBeds: 1,
    packageType: "Breakfast + Dinner",
    specialRequests: "Late afternoon arrival",
  });
  assert.ok(url && url.startsWith("https://wa.me/916363084245?text="));
  assert.ok(url.includes("916363084245") === true);
  const officialUrl = buildWhatsappUrl(null, {
    guestName: "Asha",
    phone: "+91 9900112233",
  });
  assert.ok(officialUrl.startsWith("https://wa.me/916363084245?text="));
  const msg = buildWhatsappMessage({
    guestName: "Rohan",
    packageType: "Room Only",
  });
  assert.match(msg, /Request|current price and availability|quote|enquire/i);

  // 3. Enquiry validation rules (dates + max 4 guests + max 2 extra sleeping arrangements)
  const today = getTodayIsoDate();
  const futureYear = Number(today.slice(0, 4)) + 1;

  const valid = enquiryCreateSchema.safeParse({
    guestName: "Ananya Rao",
    phone: "+91 9900112233",
    email: "",
    checkIn: `${futureYear}-01-10`,
    checkOut: `${futureYear}-01-12`,
    guests: 4,
    packageType: "Breakfast + Lunch",
    addonBeds: 2,
    specialRequests: "Quiet room please",
  });
  assert.equal(valid.success, true);

  const tooManyGuests = enquiryCreateSchema.safeParse({
    guestName: "Ananya Rao",
    phone: "+91 9900112233",
    checkIn: `${futureYear}-01-10`,
    checkOut: `${futureYear}-01-12`,
    guests: 5,
    packageType: "Room Only",
    addonBeds: 0,
  });
  assert.equal(tooManyGuests.success, false);

  const badDates = enquiryCreateSchema.safeParse({
    guestName: "Ananya Rao",
    phone: "+91 9900112233",
    checkIn: `${futureYear}-01-15`,
    checkOut: `${futureYear}-01-15`,
    guests: 2,
    packageType: "Room Only",
    addonBeds: 0,
  });
  assert.equal(badDates.success, false);

  const pastDate = enquiryCreateSchema.safeParse({
    guestName: "Ananya Rao",
    phone: "+91 9900112233",
    checkIn: "2020-01-01",
    checkOut: "2020-01-03",
    guests: 2,
    packageType: "Room Only",
    addonBeds: 0,
  });
  assert.equal(pastDate.success, false);

  // 4. Availability overlap logic
  assert.equal(
    staysOverlapBlock("2026-12-10", "2026-12-12", "2026-12-11", "2026-12-14"),
    true
  );
  assert.equal(
    staysOverlapBlock("2026-12-10", "2026-12-12", "2026-12-12", "2026-12-14"),
    false
  );

  // 5. Auth scrypt & signed session token
  const hash = hashPasswordScrypt("CoastalEscape#2026");
  assert.equal(verifyPasswordScrypt("CoastalEscape#2026", hash), true);
  assert.equal(verifyPasswordScrypt("wrong-password", hash), false);

  process.env.ADMIN_SESSION_SECRET = "test-secret-minimum-32-characters-long";
  const token = createSessionToken("owner");
  const verified = verifySessionToken(token);
  assert.equal(verified.valid, true);
  assert.equal(verified.username, "owner");
  assert.equal(verifySessionToken(`${token}tampered`).valid, false);

  // 6. CSV formula-injection neutralization
  const csv = serializeEnquiriesCsv([
    {
      id: 1,
      guestName: "=CMD('calc')",
      phone: "+916363084245",
      email: "guest@example.com",
      checkIn: "2026-12-10",
      checkOut: "2026-12-12",
      guests: 2,
      packageType: "Room Only",
      addonBeds: 0,
      specialRequests: 'Line 1, "quoted"',
      status: "New",
      internalNotes: "",
      source: "web_form",
      createdAt: "2026-12-01T10:00:00.000Z",
    },
  ]);
  assert.ok(csv.includes("'=CMD('calc')"));
  assert.ok(csv.includes("'+916363084245"));
  assert.ok(csv.includes('"Line 1, ""quoted"""'));

  // 7. Pricing rules & coupon math
  const oneAdultNoFood = calculateStayPricing({
    checkIn: "2026-12-10",
    checkOut: "2026-12-12",
    adults: 1,
    children5To10: 0,
    childrenUnder5: 0,
    includeUnder5Food: true,
    packageType: "Room Only",
  });
  assert.equal(oneAdultNoFood.nights, 2);
  assert.equal(oneAdultNoFood.baseSubtotalInr, 4000);

  const oneAdultFood = calculateStayPricing({
    checkIn: "2026-12-10",
    checkOut: "2026-12-11",
    adults: 1,
    children5To10: 0,
    childrenUnder5: 0,
    includeUnder5Food: true,
    packageType: "Breakfast + Dinner",
  });
  assert.equal(oneAdultFood.baseSubtotalInr, 2500);

  const familyStayWithCoupon = calculateStayPricing(
    {
      checkIn: "2026-12-10",
      checkOut: "2026-12-12",
      adults: 2,
      children5To10: 1,
      childrenUnder5: 1,
      includeUnder5Food: true,
      packageType: "Breakfast + Lunch",
    },
    undefined,
    { code: "10JDSKS", discountType: "percent", discountValue: 10 }
  );
  // 2 adults with food (3000) + 1 child 5-10 with food (500) + 1 child <5 default food (300) = 3800/night * 2 = 7600
  assert.equal(familyStayWithCoupon.nightlyTotal, 3800);
  assert.equal(familyStayWithCoupon.baseSubtotalInr, 7600);
  assert.equal(familyStayWithCoupon.discountInr, 760);
  assert.equal(familyStayWithCoupon.finalAmountInr, 6840);
  assert.equal(familyStayWithCoupon.finalAmountPaise, 684000);

  // Under 5 room-only is free
  const under5NoFood = calculateStayPricing({
    checkIn: "2026-12-10",
    checkOut: "2026-12-11",
    adults: 2,
    children5To10: 1,
    childrenUnder5: 1,
    includeUnder5Food: true,
    packageType: "Room Only",
  });
  assert.equal(under5NoFood.nightlyTotal, 2800); // 2500 + 300 + 0

  // 3 adults rejected (max 2 adults online)
  assert.throws(() =>
    calculateStayPricing({
      checkIn: "2026-12-10",
      checkOut: "2026-12-11",
      adults: 3,
      children5To10: 0,
      childrenUnder5: 0,
      includeUnder5Food: false,
      packageType: "Room Only",
    })
  );

  // 8. Coupon formatting & normalization
  const code = generateCouponCodeCandidate("10", 5);
  assert.match(code, /^10[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/);
  assert.equal(normalizeCouponCode("  10jdSks "), "10JDSKS");

  // 9. Razorpay HMAC signature verification (positive & tampered rejection)
  const origRzpId = process.env.RAZORPAY_KEY_ID;
  const origRzpSecret = process.env.RAZORPAY_KEY_SECRET;
  const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  try {
    process.env.RAZORPAY_KEY_ID = "rzp_test_key";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_12345";
    process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_webhook_secret_12345";

    const sigPayload = "plink_123|EDEN-20261129-AAAA|paid|pay_999";
    const validSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(sigPayload)
      .digest("hex");

    assert.equal(
      verifyPaymentLinkCallbackSignature({
        razorpay_payment_link_id: "plink_123",
        razorpay_payment_link_reference_id: "EDEN-20261129-AAAA",
        razorpay_payment_link_status: "paid",
        razorpay_payment_id: "pay_999",
        razorpay_signature: validSig,
      }),
      true
    );

    assert.equal(
      verifyPaymentLinkCallbackSignature({
        razorpay_payment_link_id: "plink_123",
        razorpay_payment_link_reference_id: "EDEN-20261129-AAAA",
        razorpay_payment_link_status: "paid",
        razorpay_payment_id: "pay_999",
        razorpay_signature: validSig.replace(/^./, validSig[0] === "a" ? "b" : "a"),
      }),
      false
    );

    const whBody = JSON.stringify({ event: "payment_link.paid" });
    const whSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(whBody)
      .digest("hex");
    assert.equal(verifyRazorpayWebhookSignature(whBody, whSig), true);
    assert.equal(verifyRazorpayWebhookSignature(whBody, "invalid"), false);
  } finally {
    process.env.RAZORPAY_KEY_ID = origRzpId;
    process.env.RAZORPAY_KEY_SECRET = origRzpSecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
  }

  console.log("All core domain, security, WhatsApp, validation, and CSV checks passed.");
}

async function runAsyncAuthChecks() {
  assert.equal(isValidScryptHash(hashPasswordScrypt("CoastalEscape#2026")), true);
  assert.equal(
    isValidScryptHash(
      "a7a06fa000000000000000000000000000000000000000000000000000000000"
    ),
    false
  );
  assert.equal(isValidScryptHash(""), false);

  assert.equal(
    shouldUseSecureCookie(new Request("http://127.0.0.1:3000/api/admin/login")),
    false
  );
  assert.equal(
    shouldUseSecureCookie(new Request("https://theeden.example.com/api/admin/login")),
    true
  );
  assert.equal(
    shouldUseSecureCookie(
      new Request("http://127.0.0.1:3000/api/admin/login", {
        headers: { "x-forwarded-proto": "https" },
      })
    ),
    true
  );

  const origDb = process.env.DATABASE_URL;
  const origUser = process.env.ADMIN_USERNAME;
  const origHash = process.env.ADMIN_PASSWORD_HASH;
  const origPass = process.env.ADMIN_PASSWORD;
  try {
    process.env.DATABASE_URL = "";
    process.env.ADMIN_USERNAME = "owner";
    // Non-scrypt hash must not block configured ADMIN_PASSWORD fallback
    process.env.ADMIN_PASSWORD_HASH =
      "a7a06fa000000000000000000000000000000000000000000000000000000000";
    process.env.ADMIN_PASSWORD = "fallback-password";
    assert.equal(
      (await verifyAdminCredentials("owner", "fallback-password")).ok,
      true
    );
    assert.equal(
      (await verifyAdminCredentials("owner", "wrong-password")).ok,
      false
    );

    // Valid scrypt hash must be enforced strictly and never fall back to ADMIN_PASSWORD
    process.env.ADMIN_PASSWORD_HASH = hashPasswordScrypt("scrypt-secret-pass");
    assert.equal(
      (await verifyAdminCredentials("owner", "scrypt-secret-pass")).ok,
      true
    );
    assert.equal(
      (await verifyAdminCredentials("owner", "fallback-password")).ok,
      false
    );

    // Legacy weak default 12345678 must always be rejected
    process.env.ADMIN_PASSWORD_HASH = "";
    process.env.ADMIN_PASSWORD = "12345678";
    assert.equal(
      (await verifyAdminCredentials("owner", "12345678")).ok,
      false
    );

    // AWS Amplify process.env.secrets JSON must take priority when present
    const origSecrets = process.env.secrets;
    process.env.secrets = JSON.stringify({
      ADMIN_PASSWORD: "aws-secret-strong-password",
    });
    assert.equal(
      (await verifyAdminCredentials("owner", "aws-secret-strong-password")).ok,
      true
    );
    assert.equal(
      (await verifyAdminCredentials("owner", "12345678")).ok,
      false
    );
    process.env.secrets = origSecrets;
  } finally {
    process.env.DATABASE_URL = origDb;
    process.env.ADMIN_USERNAME = origUser;
    process.env.ADMIN_PASSWORD_HASH = origHash;
    process.env.ADMIN_PASSWORD = origPass;
  }

  console.log("All async auth fallback and cookie checks passed.");
}

run();
runAsyncAuthChecks().catch((err) => {
  console.error(err);
  process.exit(1);
});

