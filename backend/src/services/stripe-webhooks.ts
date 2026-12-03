import mongoose from "mongoose";
import type Stripe from "stripe";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { Cart } from "../models/cart.model.js";
import { StripeWebhookEvent } from "../models/stripe-webhook-event.model.js";
import { Notification } from "../models/notification.model.js";

export interface StripeWebhookResult {
  received: true;
  duplicate?: true;
  ignored?: true;
}

async function clearCheckoutCartIfUnchanged(
  cartOwner: string | undefined,
  orderItems: Array<{ productId: mongoose.Types.ObjectId; quantity: number }>,
  session?: mongoose.ClientSession,
): Promise<void> {
  if (!cartOwner) return;
  const exactCartFilter = {
    owner: cartOwner,
    items: { $size: orderItems.length },
    $and: orderItems.map((item) => ({
      items: { $elemMatch: { product: item.productId, quantity: item.quantity } },
    })),
  };
  await Cart.updateOne(
    exactCartFilter,
    { $set: { items: [] } },
    session ? { session } : {},
  );
}

export async function clearPaidCheckoutCart(
  orderId: string,
  cartOwner: string,
  checkoutKey: string,
): Promise<void> {
  const order = await Order.findOne({
    _id: orderId,
    checkoutOwner: cartOwner,
    checkoutKey,
    status: "paid",
    inventoryDeductedAt: { $ne: null },
  })
    .select("+checkoutOwner +checkoutKey")
    .lean();
  if (order) {
    await clearCheckoutCartIfUnchanged(order.checkoutOwner ?? undefined, order.items);
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return error instanceof mongoose.mongo.MongoServerError && error.code === 11000;
}

export async function processStripeWebhookEvent(event: Stripe.Event): Promise<StripeWebhookResult> {
  if (
    event.type !== "payment_intent.succeeded" &&
    event.type !== "payment_intent.payment_failed" &&
    event.type !== "payment_intent.canceled"
  ) {
    return { received: true, ignored: true };
  }

  const intent = event.data.object as Stripe.PaymentIntent;
  const session = await mongoose.startSession();
  let duplicate = false;
  let ignored = false;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ stripePaymentIntentId: intent.id })
        .select("+checkoutOwner")
        .session(session);
      if (!order) {
        ignored = true;
        return;
      }

      await StripeWebhookEvent.create(
        [{ eventId: event.id, type: event.type }],
        { session },
      );

      if (event.type === "payment_intent.succeeded") {
        const expectedAmount = Math.round(order.totalAmount * 100);
        if (
          intent.status !== "succeeded" ||
          intent.amount_received !== expectedAmount ||
          intent.currency.toLowerCase() !== "eur"
        ) {
          throw new Error("Stripe payment details do not match the order");
        }

        if (!order.inventoryDeductedAt) {
          if (order.status === "cancelled") {
            throw new Error("A cancelled order cannot be fulfilled");
          }

          for (const item of order.items) {
            const product = await Product.findOneAndUpdate(
              { _id: item.productId, stock: { $gte: item.quantity } },
              { $inc: { stock: -item.quantity } },
              { new: true, session },
            );
            if (!product) {
              throw new Error("Insufficient stock to fulfill the paid order");
            }
          }

          order.status = "paid";
          order.inventoryDeductedAt = new Date();
          await order.save({ session });
          if (order.user) {
            await Notification.create(
              [{
                user: order.user,
                order: order._id,
                sourceEventId: event.id,
                type: "order_paid",
                message: "Votre paiement est confirmé et votre commande est en préparation.",
              }],
              { session },
            );
          }
        }
        await clearCheckoutCartIfUnchanged(order.checkoutOwner ?? undefined, order.items, session);
        return;
      }

      if (order.status === "pending" || order.status === "failed") {
        order.status = event.type === "payment_intent.canceled" ? "cancelled" : "failed";
        await order.save({ session });
        if (order.user) {
          const cancelled = event.type === "payment_intent.canceled";
          await Notification.create(
            [{
              user: order.user,
              order: order._id,
              sourceEventId: event.id,
              type: cancelled ? "order_cancelled" : "order_failed",
              message: cancelled
                ? "Votre paiement a été annulé. Vous pouvez reprendre la commande."
                : "Le paiement n’a pas abouti. Vous pouvez réessayer depuis votre compte.",
            }],
            { session },
          );
        }
      }
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      duplicate = true;
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }

  if (duplicate) return { received: true, duplicate: true };
  if (ignored) return { received: true, ignored: true };
  return { received: true };
}
