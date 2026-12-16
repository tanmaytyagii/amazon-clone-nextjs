import { describe, expect, it } from "vitest";
import { absoluteUrl, cn, compactNumber, formatPrice, getDiscount } from "@/lib/utils";

describe("display helpers", () => {
  it("merges conflicting Tailwind classes", () => {
    expect(cn("px-2", "px-4", "hidden")).toBe("px-4 hidden");
  });

  it("formats INR and compact counts", () => {
    expect(formatPrice(1234)).toContain("1,234");
    expect(formatPrice(1234)).toContain("₹");
    expect(compactNumber(1200)).toBe("1.2K");
  });

  it("calculates a rounded discount percentage", () => {
    expect(getDiscount(75, 100)).toBe(25);
    expect(getDiscount(67, 100)).toBe(33);
  });

  it("uses the configured public base URL", () => {
    const previous = process.env.NEXT_PUBLIC_APP_URL;
    try {
      process.env.NEXT_PUBLIC_APP_URL = "https://shop.example";
      expect(absoluteUrl("/cart")).toBe("https://shop.example/cart");
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = previous;
    }
  });
});
