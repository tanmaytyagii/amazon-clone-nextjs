import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { calculateCheckoutTotals } from "@/lib/delivery";
import { getProductById } from "@/lib/products";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/utils";
import { checkoutSchema } from "@/lib/validators";
import { stripe } from "@/lib/stripe";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Sign in before checkout." }, { status: 401 });
  }

  const payload = checkoutSchema.parse(await request.json());
  const productIds = payload.items.map((item) => item.productId);

  const dbProducts = await prisma.product.findMany({
    where: { id: { in: productIds } }
  });

  const catalogProducts =
    dbProducts.length > 0
      ? dbProducts
      : (
          await Promise.all(payload.items.map((item) => getProductById(item.productId)))
        ).filter((product): product is NonNullable<typeof product> => Boolean(product));

  const orderItems = payload.items.map((item) => {
    const product = catalogProducts.find((entry) => entry.id === item.productId);

    if (!product) {
      throw new Error("Product no longer exists.");
    }

    return {
      product,
      quantity: item.quantity
    };
  });

  const subtotal = orderItems.reduce((total, item) => total + item.product.price * item.quantity, 0);
  const { discount, shipping, tax, total } = calculateCheckoutTotals(subtotal, payload.couponCode, payload.deliveryMethod);

  const order = await prisma.order.create({
    data: {
      userId: session.user.id,
      subtotal,
      shipping,
      tax,
      discount,
      total,
      couponCode: discount > 0 ? payload.couponCode?.toUpperCase() : null,
      deliveryMethod: payload.deliveryMethod,
      shippingFullName: payload.address.fullName,
      shippingPhone: payload.address.phone,
      shippingLine1: payload.address.line1,
      shippingLine2: payload.address.line2,
      shippingCity: payload.address.city,
      shippingState: payload.address.state,
      shippingPincode: payload.address.pincode,
      items: {
        create: orderItems.map(({ product, quantity }) => ({
          productId: product.id,
          title: product.title,
          image: product.images[0],
          price: product.price,
          quantity
        }))
      }
    }
  });

  const checkout = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: session.user.email ?? undefined,
    // Stripe sees the same three positive components as the order total. The coupon
    // is already reflected in the items amount, so no negative line item is needed.
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "inr",
          unit_amount: Math.round((subtotal - discount) * 100),
          product_data: {
            name: discount > 0 ? "Items after coupon" : "Items",
            description: orderItems.map(({ product, quantity }) => `${product.title} × ${quantity}`).join(", ").slice(0, 500)
          }
        }
      },
      ...(shipping > 0 ? [{
        quantity: 1,
        price_data: { currency: "inr", unit_amount: Math.round(shipping * 100), product_data: { name: "Delivery" } }
      }] : []),
      ...(tax > 0 ? [{
        quantity: 1,
        price_data: { currency: "inr", unit_amount: Math.round(tax * 100), product_data: { name: "Estimated tax" } }
      }] : [])
    ],
    success_url: absoluteUrl(`/checkout/success?orderId=${order.id}`),
    cancel_url: absoluteUrl("/cart"),
    metadata: {
      orderId: order.id,
      userId: session.user.id
    }
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { stripeCheckoutSession: checkout.id }
  });

  return NextResponse.json({ url: checkout.url, orderId: order.id });
}
