import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody } from "@/lib/api";
import { applyCoupon } from "@/lib/delivery";

const couponRequestSchema = z.object({
  code: z.string().trim().min(1),
  subtotal: z.number().positive().finite()
});

export async function POST(request: Request) {
  const parsed = await parseBody(request, couponRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { code, subtotal } = parsed.data;

  const result = applyCoupon(subtotal, code);
  return NextResponse.json({
    valid: result.discount > 0,
    discount: result.discount,
    message: result.message
  });
}
