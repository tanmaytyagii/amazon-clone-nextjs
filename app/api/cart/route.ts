import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

import { parseBody } from "@/lib/api";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cartItemSchema } from "@/lib/validators";

const productIdSchema = z.object({ productId: z.string().min(1) });

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ items: [] });
  }

  const items = await prisma.cartItem.findMany({
    where: { userId: session.user.id },
    include: { product: true },
    orderBy: { updatedAt: "desc" }
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Sign in to sync your cart." }, { status: 401 });
  }

  const parsed = await parseBody(request, cartItemSchema);
  if (!parsed.ok) return parsed.response;
  const payload = parsed.data;
  const item = await prisma.cartItem.upsert({
    where: {
      userId_productId: {
        userId: session.user.id,
        productId: payload.productId
      }
    },
    update: { quantity: payload.quantity },
    create: {
      userId: session.user.id,
      productId: payload.productId,
      quantity: payload.quantity
    },
    include: { product: true }
  });

  return NextResponse.json({ item });
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const parsed = await parseBody(request, productIdSchema);
  if (!parsed.ok) return parsed.response;
  const { productId } = parsed.data;

  await prisma.cartItem.delete({
    where: {
      userId_productId: {
        userId: session.user.id,
        productId
      }
    }
  });

  return NextResponse.json({ ok: true });
}
