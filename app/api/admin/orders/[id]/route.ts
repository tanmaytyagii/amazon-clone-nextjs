import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody } from "@/lib/api";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const statusSchema = z.object({
  status: z.enum([
    "PENDING",
    "PAID",
    "PROCESSING",
    "PACKED",
    "SHIPPED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
    "RETURNED"
  ])
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ message: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const parsed = await parseBody(request, statusSchema);
  if (!parsed.ok) return parsed.response;
  const payload = parsed.data;
  const order = await prisma.order.update({
    where: { id },
    data: payload
  });

  return NextResponse.json({ order });
}
