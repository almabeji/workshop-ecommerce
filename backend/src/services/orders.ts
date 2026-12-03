import mongoose from "mongoose";
import { z } from "zod";
import { Cart } from "../models/cart.model.js";
import { Coupon } from "../models/coupon.model.js";
import { Order } from "../models/order.model.js";
import type { ProductDocument } from "../models/product.model.js";
import type { StripePaymentGateway } from "./stripe.js";

const checkoutIdentitySchema = z.string().uuid();

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

export interface CheckoutResult {
  orderId: string;
  clientSecret: string;
  amount: number;
  currency: string;
}

export interface OrderQuote {
  items: Array<{
    productId: mongoose.Types.ObjectId;
    name: string;
    unitPrice: number;
    quantity: number;
    lineAmount: number;
  }>;
  subtotal: number;
  discount: number;
  total: number;
  couponCode?: string;
}

function assertCheckoutIdentity(value: string): void {
  if (!checkoutIdentitySchema.safeParse(value).success) {
    throw new CheckoutError("Invalid checkout identity", 400);
  }
}

function paymentIntentResponse(intent: { client_secret: string | null }, orderId: string, amount: number): CheckoutResult {
  if (!intent.client_secret) {
    throw new CheckoutError("Payment could not be initialized", 502);
  }
  return {
    orderId,
    clientSecret: intent.client_secret,
    amount,
    currency: "eur",
  };
}

export async function getOrderQuote(cartOwner: string, couponCode?: string): Promise<OrderQuote> {
  assertCheckoutIdentity(cartOwner);
  const cart = await Cart.findOne({ owner: cartOwner }).populate<{
    items: Array<{ product: mongoose.HydratedDocument<ProductDocument> | null; quantity: number }>;
  }>("items.product", "name price stock");
  if (!cart || cart.items.length === 0) {
    throw new CheckoutError("The cart is empty", 400);
  }

  const items = cart.items.map((item) => {
    if (!item.product) {
      throw new CheckoutError("A product in the cart is no longer available", 409);
    }
    const product = item.product;
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > product.stock) {
      throw new CheckoutError("Insufficient stock for an item in the cart", 409, {
        productId: product._id.toString(),
        available: product.stock,
        requested: item.quantity,
      });
    }
    return {
      productId: product._id,
      name: product.name,
      unitPrice: product.price,
      quantity: item.quantity,
      lineAmount: Math.round(product.price * 100) * item.quantity,
    };
  });
  const subtotalCents = items.reduce((total, item) => total + item.lineAmount, 0);
  if (!Number.isSafeInteger(subtotalCents)) {
    throw new CheckoutError("The order total is invalid", 400);
  }

  let discountCents = 0;
  let normalizedCode: string | undefined;
  if (couponCode) {
    normalizedCode = couponCode.trim().toUpperCase();
    const coupon = await Coupon.findOne({ code: normalizedCode, active: true }).lean();
    const now = new Date();
    if (
      !coupon ||
      (coupon.startsAt && coupon.startsAt > now) ||
      (coupon.expiresAt && coupon.expiresAt <= now) ||
      subtotalCents < Math.round(coupon.minimumOrderAmount * 100)
    ) {
      throw new CheckoutError("The coupon is invalid, expired or does not meet the minimum order amount", 400);
    }
    discountCents = coupon.discountType === "percentage"
      ? Math.round(subtotalCents * coupon.discountValue / 100)
      : Math.round(coupon.discountValue * 100);
    discountCents = Math.min(discountCents, subtotalCents);
  }

  const totalCents = subtotalCents - discountCents;
  if (totalCents < 50) {
    throw new CheckoutError("The order total is below the minimum or invalid", 400);
  }
  return {
    items,
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    total: totalCents / 100,
    ...(normalizedCode ? { couponCode: normalizedCode } : {}),
  };
}

export async function createOrderPaymentIntent(
  cartOwner: string,
  checkoutKey: string,
  userId: string | undefined,
  gateway: StripePaymentGateway,
  couponCode?: string,
): Promise<CheckoutResult> {
  assertCheckoutIdentity(cartOwner);
  assertCheckoutIdentity(checkoutKey);

  const existing = await Order.findOne({ checkoutOwner: cartOwner, checkoutKey })
    .select("+checkoutOwner +checkoutKey");
  if (existing) {
    if ((existing.couponCode || undefined) !== (couponCode?.trim().toUpperCase() || undefined)) {
      throw new CheckoutError("This checkout attempt already exists with different coupon details", 409);
    }
    const intent = await gateway.retrievePaymentIntent(existing.stripePaymentIntentId);
    return paymentIntentResponse(intent, existing.id, Math.round(existing.totalAmount * 100));
  }

  const quote = await getOrderQuote(cartOwner, couponCode);
  const amount = Math.round(quote.total * 100);

  let intent;
  try {
    intent = await gateway.createPaymentIntent(
      {
        amount,
        currency: "eur",
        automatic_payment_methods: { enabled: true },
        metadata: {
          cartOwner,
          checkoutKey,
          ...(quote.couponCode ? { couponCode: quote.couponCode } : {}),
        },
      },
      { idempotencyKey: `${cartOwner}:${checkoutKey}` },
    );
  } catch (error) {
    if (error instanceof Error && error.name === "StripeInvalidRequestError") {
      throw new CheckoutError("Payment could not be initialized", 400);
    }
    throw error;
  }

  try {
    const order = await Order.create({
      user: userId ? new mongoose.Types.ObjectId(userId) : null,
      items: quote.items.map(({ productId, name, unitPrice, quantity }) => ({
        productId,
        name,
        unitPrice,
        quantity,
      })),
      subtotalAmount: quote.subtotal,
      discountAmount: quote.discount,
      ...(quote.couponCode ? { couponCode: quote.couponCode } : {}),
      totalAmount: quote.total,
      stripePaymentIntentId: intent.id,
      checkoutKey,
      checkoutOwner: cartOwner,
      status: "pending",
    });
    return paymentIntentResponse(intent, order.id, amount);
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      const existingOrder = await Order.findOne({ checkoutOwner: cartOwner, checkoutKey })
        .select("+checkoutOwner +checkoutKey");
      if (existingOrder) {
        const existingIntent = await gateway.retrievePaymentIntent(existingOrder.stripePaymentIntentId);
        return paymentIntentResponse(
          existingIntent,
          existingOrder.id,
          Math.round(existingOrder.totalAmount * 100),
        );
      }
    }
    try {
      await gateway.cancelPaymentIntent(intent.id);
    } catch (cancelError) {
      throw new AggregateError(
        [error, cancelError],
        "Order creation failed and the unassociated payment intent could not be cancelled",
      );
    }
    throw error;
  }
}
