import type { CouponDiscountType, PackageOption } from "@/db/schema";
import {
  DEFAULT_PRICING_SETTINGS,
  type PublicPricingSettings,
} from "@/db/defaults";

export type StayPricingInput = {
  checkIn: string;
  checkOut: string;
  adults: number;
  children5To10: number;
  childrenUnder5: number;
  includeUnder5Food: boolean;
  packageType: PackageOption;
};

export type CouponPricingInput = {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
};

export type CalculatedStayBreakdown = {
  nights: number;
  withFood: boolean;
  adults: number;
  children5To10: number;
  childrenUnder5: number;
  includeUnder5Food: boolean;
  adultNightlyRate: number;
  child5To10NightlyTotal: number;
  childUnder5NightlyTotal: number;
  nightlyTotal: number;
  baseSubtotalInr: number;
  discountInr: number;
  finalAmountInr: number;
  finalAmountPaise: number;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Computes whole night count between two YYYY-MM-DD dates strictly in UTC calendar days.
 * Returns 0 if dates are malformed or checkOut <= checkIn.
 */
export function calculateStayNights(checkIn: string, checkOut: string): number {
  if (!ISO_DATE_RE.test(checkIn) || !ISO_DATE_RE.test(checkOut)) {
    return 0;
  }
  const startMs = Date.parse(`${checkIn}T00:00:00Z`);
  const endMs = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return 0;
  }
  return Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
}

/**
 * Computes exact stay tariff in INR and paise using server pricing rules.
 * Mirrors the exact tariff table:
 * - 1 adult (or >10y): ₹2,000 without food / ₹2,500 with food (Breakfast + 1 meal)
 * - 2 adults (or >10y): ₹2,500 without food / ₹3,000 with food
 * - Children 5–10y: ₹300 without food / ₹500 with food per child/night
 * - Children <5y: ₹0 stay; ₹300 default kid food per child/night when dining with food
 */
export function calculateStayPricing(
  input: StayPricingInput,
  pricing: PublicPricingSettings = DEFAULT_PRICING_SETTINGS,
  coupon?: CouponPricingInput | null
): CalculatedStayBreakdown {
  const nights = calculateStayNights(input.checkIn, input.checkOut);
  if (nights < 1) {
    throw new Error("Check-out date must be at least 1 night after check-in date.");
  }
  if (nights > 30) {
    throw new Error("Online bookings support up to 30 nights per reservation. Please enquire on WhatsApp for longer stays.");
  }

  const maxAdults = Math.max(1, pricing.maxAdults || 2);
  const maxGuests = Math.max(maxAdults, pricing.maxTotalGuests || 4);

  if (!Number.isInteger(input.adults) || input.adults < 1 || input.adults > maxAdults) {
    throw new Error(
      `Online booking supports 1 to ${maxAdults} adults (ages above 10). For larger groups, please enquire on WhatsApp.`
    );
  }
  if (!Number.isInteger(input.children5To10) || input.children5To10 < 0) {
    throw new Error("Children (ages 5–10) count cannot be negative.");
  }
  if (!Number.isInteger(input.childrenUnder5) || input.childrenUnder5 < 0) {
    throw new Error("Children (below 5 years) count cannot be negative.");
  }

  const totalGuests = input.adults + input.children5To10 + input.childrenUnder5;
  if (totalGuests > maxGuests) {
    throw new Error(
      `Our single private beachfront room accommodates a maximum of ${maxGuests} guests total.`
    );
  }

  const withFood = input.packageType !== "Room Only";

  let adultNightlyRate: number;
  if (input.adults === 1) {
    adultNightlyRate = withFood ? pricing.oneAdultWithFood : pricing.oneAdultRoomOnly;
  } else {
    adultNightlyRate = withFood ? pricing.twoAdultsWithFood : pricing.twoAdultsRoomOnly;
  }

  const perChild5To10Rate = withFood
    ? pricing.child5To10WithFood
    : pricing.child5To10RoomOnly;
  const child5To10NightlyTotal = input.children5To10 * perChild5To10Rate;

  const perChildUnder5Rate =
    withFood && input.includeUnder5Food
      ? pricing.childUnder5DefaultFood
      : pricing.childUnder5RoomOnly;
  const childUnder5NightlyTotal = input.childrenUnder5 * perChildUnder5Rate;

  const nightlyTotal =
    adultNightlyRate + child5To10NightlyTotal + childUnder5NightlyTotal;
  const baseSubtotalInr = nightlyTotal * nights;

  let discountInr = 0;
  if (coupon && coupon.discountValue > 0 && baseSubtotalInr > 0) {
    if (coupon.discountType === "percent") {
      const clampedPct = Math.min(90, Math.max(1, coupon.discountValue));
      discountInr = Math.floor((baseSubtotalInr * clampedPct) / 100);
    } else {
      discountInr = coupon.discountValue;
    }
    // Never reduce total below ₹1 (Razorpay minimum 100 paise)
    discountInr = Math.min(Math.max(0, discountInr), Math.max(0, baseSubtotalInr - 1));
  }

  const finalAmountInr = Math.max(1, baseSubtotalInr - discountInr);

  return {
    nights,
    withFood,
    adults: input.adults,
    children5To10: input.children5To10,
    childrenUnder5: input.childrenUnder5,
    includeUnder5Food: withFood && input.includeUnder5Food,
    adultNightlyRate,
    child5To10NightlyTotal,
    childUnder5NightlyTotal,
    nightlyTotal,
    baseSubtotalInr,
    discountInr,
    finalAmountInr,
    finalAmountPaise: finalAmountInr * 100,
  };
}
