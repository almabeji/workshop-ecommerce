import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import Stripe from "stripe";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { app } from "../app.js";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { StripeWebhookEvent } from "../models/stripe-webhook-event.model.js";
import { Notification } from "../models/notification.model.js";
import { User } from "../models/user.model.js";
import { Cart } from "../models/cart.model.js";

let mongo: MongoMemoryReplSet;
let productId: mongoose.Types.ObjectId;
let paymentIntentId: string;
let orderId: mongoose.Types.ObjectId;
const secretKey = "sk_test_webhook_signature_only";
const webhookSecret = "whsec_webhook_test_secret";
const stripe = new Stripe(secretKey);
const originalStripeSecretKey = process.env.STRIPE_SECRET_KEY;
const originalStripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
jest.setTimeout(30_000);

function createEvent(
  type: "payment_intent.succeeded" | "payment_intent.payment_failed" | "payment_intent.canceled",
  id: string,
  overrides: Partial<Stripe.PaymentIntent> = {},
): Stripe.Event {
  const intent = {
    id: paymentIntentId,
    object: "payment_intent",
    amount: 4000,
    amount_received: type === "payment_intent.succeeded" ? 4000 : 0,
    currency: "eur",
    status: type === "payment_intent.succeeded"
      ? "succeeded"
      : type === "payment_intent.canceled"
        ? "canceled"
        : "requires_payment_method",
    ...overrides,
  };
  return {
    id,
    object: "event",
    api_version: "2025-02-24.acacia",
    created: Math.floor(Date.now() / 1000),
    data: { object: intent },
    livemode: false,
    pending_webhooks: 1,
    request: { id: null, idempotency_key: null },
    type,
  } as Stripe.Event;
}

function postEvent(event: Stripe.Event, signatureOverride?: string) {
  const payload = JSON.stringify(event);
  const signature = signatureOverride || stripe.webhooks.generateTestHeaderString({
    payload,
    secret: webhookSecret,
  });
  return request(app)
    .post("/api/webhooks/stripe")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", signature)
    .send(payload);
}

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  process.env.STRIPE_SECRET_KEY = secretKey;
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;
  await Promise.all([
    Order.deleteMany({}),
    Notification.deleteMany({}),
    Cart.deleteMany({}),
    Product.deleteMany({}),
    StripeWebhookEvent.deleteMany({}),
    User.deleteMany({}),
  ]);
  const product = await Product.create({
    name: "Webhook test product",
    description: "Test inventory",
    price: 20,
    category: "Test",
    stock: 5,
    image: "https://example.com/webhook-product.jpg",
  });
  productId = product._id;
  paymentIntentId = `pi_${new mongoose.Types.ObjectId().toString()}`;
  const order = await Order.create({
    items: [{ productId, name: product.name, unitPrice: 20, quantity: 2 }],
    totalAmount: 40,
    stripePaymentIntentId: paymentIntentId,
    status: "pending",
  });
  orderId = order._id;
});

afterEach(() => {
  if (originalStripeSecretKey === undefined) {
    delete process.env.STRIPE_SECRET_KEY;
  } else {
    process.env.STRIPE_SECRET_KEY = originalStripeSecretKey;
  }
  if (originalStripeWebhookSecret === undefined) {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  } else {
    process.env.STRIPE_WEBHOOK_SECRET = originalStripeWebhookSecret;
  }
});

describe("Stripe payment webhooks", () => {
  it("rejects requests without a Stripe signature", async () => {
    await request(app)
      .post("/api/webhooks/stripe")
      .set("Content-Type", "application/json")
      .send("{}")
      .expect(400, { error: "A signed Stripe webhook payload is required" });
  });

  it("reports missing webhook configuration without processing the event", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;

    await postEvent(createEvent("payment_intent.payment_failed", "evt_missing_webhook_secret"))
      .expect(503, { error: "Stripe webhook is not configured" });

    expect(await StripeWebhookEvent.countDocuments()).toBe(0);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("pending");
  });

  it("verifies signatures, confirms the order and decrements stock once", async () => {
    const event = createEvent("payment_intent.succeeded", "evt_payment_success");

    await postEvent(event).expect(200, { received: true });

    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(3);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("paid");
    expect(await Order.findById(orderId).then((order) => order?.inventoryDeductedAt)).toBeInstanceOf(Date);
  });

  it("clears the unchanged checkout cart only after the signed payment succeeds", async () => {
    const cartOwner = randomUUID();
    const checkoutKey = randomUUID();
    await Cart.create({
      owner: cartOwner,
      items: [{ product: productId, quantity: 2 }],
      expiresAt: new Date(Date.now() + 60_000),
    });
    await Order.updateOne(
      { _id: orderId },
      { $set: { checkoutOwner: cartOwner, checkoutKey } },
    );

    await postEvent(createEvent("payment_intent.payment_failed", "evt_cart_retained"))
      .expect(200, { received: true });
    expect(await Cart.findOne({ owner: cartOwner }).then((cart) => cart?.items)).toHaveLength(1);

    await postEvent(createEvent("payment_intent.succeeded", "evt_cart_cleared"))
      .expect(200, { received: true });
    expect(await Cart.findOne({ owner: cartOwner }).then((cart) => cart?.items)).toHaveLength(0);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("paid");
  });

  it("preserves cart changes made after checkout started", async () => {
    const cartOwner = randomUUID();
    const checkoutKey = randomUUID();
    await Cart.create({
      owner: cartOwner,
      items: [{ product: productId, quantity: 3 }],
      expiresAt: new Date(Date.now() + 60_000),
    });
    await Order.updateOne(
      { _id: orderId },
      { $set: { checkoutOwner: cartOwner, checkoutKey } },
    );

    await postEvent(createEvent("payment_intent.succeeded", "evt_cart_changed"))
      .expect(200, { received: true });

    expect(await Cart.findOne({ owner: cartOwner }).then((cart) => cart?.items[0]?.quantity)).toBe(3);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("paid");
  });

  it("is idempotent for duplicate events and separate success events", async () => {
    const firstEvent = createEvent("payment_intent.succeeded", "evt_payment_success_first");
    const secondEvent = createEvent("payment_intent.succeeded", "evt_payment_success_second");

    await postEvent(firstEvent).expect(200);
    await postEvent(firstEvent).expect(200, { received: true, duplicate: true });
    await postEvent(secondEvent).expect(200, { received: true });

    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(3);
  });

  it("rejects an invalid signature without changing the order or stock", async () => {
    const event = createEvent("payment_intent.succeeded", "evt_invalid_signature");

    await postEvent(event, "t=1,v1=invalid").expect(400);

    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(5);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("pending");
    expect(await StripeWebhookEvent.countDocuments()).toBe(0);
  });

  it("rejects mismatched payment amounts and rolls back all database changes", async () => {
    const event = createEvent("payment_intent.succeeded", "evt_wrong_amount", {
      amount_received: 3500,
    });

    await postEvent(event).expect(500, { error: "Internal server error" });

    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(5);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("pending");
    expect(await StripeWebhookEvent.countDocuments()).toBe(0);
  });

  it("marks a failed attempt and allows a later successful retry", async () => {
    await postEvent(createEvent("payment_intent.payment_failed", "evt_payment_failed"))
      .expect(200, { received: true });
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("failed");
    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(5);

    await postEvent(createEvent("payment_intent.succeeded", "evt_payment_retry_success"))
      .expect(200, { received: true });
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("paid");
    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(3);
  });

  it("cancels the order without decrementing stock", async () => {
    await postEvent(createEvent("payment_intent.canceled", "evt_payment_canceled"))
      .expect(200, { received: true });

    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("cancelled");
    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(5);
  });

  it("creates an in-app notification for the owner of a paid order", async () => {
    const user = await User.create({
      name: "Paid Order Customer",
      email: "paid-order-customer@example.com",
      passwordHash: "hashed-password",
    });
    await Order.updateOne({ _id: orderId }, { $set: { user: user._id } });

    await postEvent(createEvent("payment_intent.succeeded", "evt_paid_order_notification"))
      .expect(200, { received: true });

    expect(await Notification.findOne({ user: user._id })).toMatchObject({
      sourceEventId: "evt_paid_order_notification",
      type: "order_paid",
    });
  });

  it("does not partially decrement inventory when an item is out of stock", async () => {
    await Product.updateOne({ _id: productId }, { $set: { stock: 1 } });

    await postEvent(createEvent("payment_intent.succeeded", "evt_insufficient_stock"))
      .expect(500, { error: "Internal server error" });

    expect(await Product.findById(productId).then((product) => product?.stock)).toBe(1);
    expect(await Order.findById(orderId).then((order) => order?.status)).toBe("pending");
    expect(await StripeWebhookEvent.countDocuments()).toBe(0);
  });
});
