export function estimateDeliveryDate(pincode?: string, isPrime = true): string {
  const days = isPrime ? (pincode?.startsWith("1") ? 1 : 2) : 5;
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
}

export function isPincodeServiceable(pincode: string): boolean {
  return /^\d{6}$/.test(pincode);
}

export function calculateTax(subtotal: number): number {
  return Math.round(subtotal * 0.18);
}

export function calculateShipping(subtotal: number, isPrime: boolean, deliveryMethod: "standard" | "express" = "standard"): number {
  const standard = isPrime || subtotal >= 499 ? 0 : 40;
  return standard + (deliveryMethod === "express" ? 99 : 0);
}

export function applyCoupon(subtotal: number, code: string): { discount: number; message: string } {
  const coupons: Record<string, { pct?: number; amt?: number; min: number }> = {
    SAVE10: { pct: 10, min: 999 },
    FLAT500: { amt: 500, min: 2999 },
    PRIME20: { pct: 20, min: 1499 }
  };

  const coupon = coupons[code.toUpperCase()];
  if (!coupon) return { discount: 0, message: "Invalid coupon code" };
  if (subtotal < coupon.min) return { discount: 0, message: `Minimum order ₹${coupon.min} required` };

  const discount = coupon.pct
    ? Math.round((subtotal * coupon.pct) / 100)
    : Math.min(coupon.amt ?? 0, subtotal);

  return { discount, message: "Coupon applied successfully" };
}

export function calculateCheckoutTotals(subtotal: number, couponCode: string | null | undefined, deliveryMethod: "standard" | "express" = "standard") {
  const discount = couponCode ? Math.min(subtotal, Math.max(0, applyCoupon(subtotal, couponCode).discount)) : 0;
  const shipping = calculateShipping(subtotal, true, deliveryMethod);
  const tax = calculateTax(subtotal - discount);
  return { discount, shipping, tax, total: subtotal - discount + shipping + tax };
}
