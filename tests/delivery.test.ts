import { describe, expect, it, vi } from "vitest";
import {
  applyCoupon,
  calculateShipping,
  calculateTax,
  estimateDeliveryDate,
  isPincodeServiceable
} from "@/lib/delivery";

describe("delivery and checkout calculations", () => {
  it("charges 18% tax, rounded to a rupee", () => {
    expect(calculateTax(100)).toBe(18);
    expect(calculateTax(99)).toBe(18);
  });

  it("makes shipping free for Prime or orders of at least ₹499", () => {
    expect(calculateShipping(498, false)).toBe(40);
    expect(calculateShipping(499, false)).toBe(0);
    expect(calculateShipping(100, true)).toBe(0);
  });

  it("checks six-digit Indian pin codes", () => {
    expect(isPincodeServiceable("110001")).toBe(true);
    expect(isPincodeServiceable("11001")).toBe(false);
    expect(isPincodeServiceable("11001a")).toBe(false);
  });

  it("applies percentage and fixed coupons only above their thresholds", () => {
    expect(applyCoupon(999, "save10").discount).toBe(100);
    expect(applyCoupon(998, "SAVE10").discount).toBe(0);
    expect(applyCoupon(2999, "FLAT500").discount).toBe(500);
    expect(applyCoupon(1499, "PRIME20").discount).toBe(300);
    expect(applyCoupon(500, "unknown").message).toBe("Invalid coupon code");
  });

  it("uses one-day Prime delivery for pin codes starting with 1", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 11, 16, 12));
      expect(estimateDeliveryDate("110001", true)).toBe(new Date(2026, 11, 17).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }));
      expect(estimateDeliveryDate("560001", false)).toBe(new Date(2026, 11, 21).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }));
    } finally {
      vi.useRealTimers();
    }
  });
});
