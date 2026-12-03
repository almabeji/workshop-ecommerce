import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { Order } from "../models/order.model.js";
import { CheckoutError, createOrderPaymentIntent, getOrderQuote } from "../services/orders.js";
import { getStripeGateway, StripeConfigurationError } from "../services/stripe.js";
import { clearPaidCheckoutCart } from "../services/stripe-webhooks.js";
import { cartOwnerSchema } from "../validators/cart.js";
import { z } from "zod";

const couponCodeSchema = z.object({
  couponCode: z.string().trim().min(3).max(32).optional(),
}).strict();
const checkoutIdentityHeadersSchema = z.object({
  cartOwner: cartOwnerSchema,
  checkoutKey: cartOwnerSchema,
});

export async function quoteOrder(request: Request, response: Response, next: NextFunction) {
  const cartOwner = cartOwnerSchema.safeParse(request.header("x-cart-id"));
  const parsed = couponCodeSchema.safeParse(request.body);
  if (!cartOwner.success || !parsed.success) {
    response.status(400).json({ error: "Valid cart identity and coupon details are required" });
    return;
  }
  try {
    const quote = await getOrderQuote(cartOwner.data, parsed.data.couponCode);
    response.json({ data: quote });
  } catch (error) {
    if (error instanceof CheckoutError) {
      response.status(error.statusCode).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function createPaymentIntent(request: Request, response: Response, next: NextFunction) {
  const cartOwner = cartOwnerSchema.safeParse(request.header("x-cart-id"));
  const checkoutKey = cartOwnerSchema.safeParse(request.header("idempotency-key"));
  const parsed = couponCodeSchema.safeParse(request.body);
  if (!cartOwner.success || !checkoutKey.success || !parsed.success) {
    response.status(400).json({
      error: "Valid X-Cart-Id and Idempotency-Key UUID headers and checkout details are required",
    });
    return;
  }

  try {
    const result = await createOrderPaymentIntent(
      cartOwner.data,
      checkoutKey.data,
      request.authUser?.id,
      getStripeGateway(),
      parsed.data.couponCode,
    );
    response.status(201).json({ data: result });
  } catch (error) {
    if (error instanceof CheckoutError) {
      response.status(error.statusCode).json({
        error: error.message,
        ...(error.details ? { details: error.details } : {}),
      });
      return;
    }
    if (error instanceof StripeConfigurationError) {
      response.status(503).json({ error: "Online payment is not available" });
      return;
    }
    next(error);
  }
}

export async function getCheckoutStatus(request: Request, response: Response, next: NextFunction) {
  const orderId = request.params.orderId;
  if (typeof orderId !== "string" || !mongoose.isValidObjectId(orderId)) {
    response.status(400).json({ error: "Invalid order ID" });
    return;
  }
  const parsed = checkoutIdentityHeadersSchema.safeParse({
    cartOwner: request.header("x-cart-id"),
    checkoutKey: request.header("idempotency-key"),
  });
  if (!parsed.success) {
    response.status(400).json({ error: "Valid checkout identity headers are required" });
    return;
  }
  try {
    const order = await Order.findOne({
      _id: orderId,
      checkoutOwner: parsed.data.cartOwner,
      checkoutKey: parsed.data.checkoutKey,
    })
      .select("status fulfillmentStatus")
      .select("+checkoutOwner +checkoutKey")
      .lean();
    if (!order) {
      response.status(404).json({ error: "Checkout order not found" });
      return;
    }
    if (order.status === "paid") {
      await clearPaidCheckoutCart(
        orderId,
        parsed.data.cartOwner,
        parsed.data.checkoutKey,
      );
    }
    response.json({
      data: {
        status: order.status,
        fulfillmentStatus: order.fulfillmentStatus ?? "unfulfilled",
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listMyOrders(request: Request, response: Response, next: NextFunction) {
  if (!request.authUser) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const orders = await Order.find({ user: new mongoose.Types.ObjectId(request.authUser.id) })
      .select("items subtotalAmount discountAmount couponCode totalAmount status fulfillmentStatus createdAt updatedAt")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    response.json({
      data: orders.map((order) => ({
        ...order,
        fulfillmentStatus: order.fulfillmentStatus ?? "unfulfilled",
      })),
    });
  } catch (error) {
    next(error);
  }
}
