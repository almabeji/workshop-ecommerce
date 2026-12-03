import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Cart } from "../models/cart.model.js";
import { Coupon } from "../models/coupon.model.js";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import type { StripePaymentGateway } from "../services/stripe.js";
import { CheckoutError, createOrderPaymentIntent } from "../services/orders.js";

let mongo: MongoMemoryServer;
let owner: string;
let checkoutKey: string;
let productId: mongoose.Types.ObjectId;

const paymentIntent = {
  id: "pi_test_order",
  client_secret: "pi_test_order_secret",
};

function createGateway(): StripePaymentGateway {
  const createPaymentIntent = jest.fn<StripePaymentGateway["createPaymentIntent"]>(
    async () => paymentIntent,
  );
  const retrievePaymentIntent = jest.fn<StripePaymentGateway["retrievePaymentIntent"]>(
    async () => paymentIntent,
  );
  const cancelPaymentIntent = jest.fn<StripePaymentGateway["cancelPaymentIntent"]>(
    async () => paymentIntent,
  );
  return {
    createPaymentIntent,
    retrievePaymentIntent,
    cancelPaymentIntent,
  };
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  owner = randomUUID();
  checkoutKey = randomUUID();
  await Promise.all([Cart.deleteMany({}), Coupon.deleteMany({}), Order.deleteMany({}), Product.deleteMany({})]);
  const product = await Product.create({
    name: "Checkout test product",
    description: "Test product",
    price: 10.25,
    category: "Test",
    stock: 5,
    image: "https://example.com/product.jpg",
  });
  productId = product._id;
  await Cart.create({
    owner,
    items: [{ product: productId, quantity: 2 }],
    expiresAt: new Date(Date.now() + 60_000),
  });
});

describe("order payment intent service", () => {
  it("uses server product prices and persists a pending order", async () => {
    const gateway = createGateway();

    const result = await createOrderPaymentIntent(owner, checkoutKey, undefined, gateway);

    expect(result).toEqual({
      orderId: expect.any(String),
      clientSecret: paymentIntent.client_secret,
      amount: 2050,
      currency: "eur",
    });
    expect(gateway.createPaymentIntent).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 2050, currency: "eur" }),
      { idempotencyKey: `${owner}:${checkoutKey}` },
    );
    const order = await Order.findById(result.orderId);
    expect(order).toMatchObject({ totalAmount: 20.5, status: "pending" });
    expect(order?.items[0]).toMatchObject({ productId, unitPrice: 10.25, quantity: 2 });
  });

  it("reuses the existing order and PaymentIntent for a retry", async () => {
    const gateway = createGateway();

    const first = await createOrderPaymentIntent(owner, checkoutKey, undefined, gateway);
    const retry = await createOrderPaymentIntent(owner, checkoutKey, undefined, gateway);

    expect(retry).toEqual(first);
    expect(gateway.createPaymentIntent).toHaveBeenCalledTimes(1);
    expect(gateway.retrievePaymentIntent).toHaveBeenCalledWith(paymentIntent.id);
    expect(await Order.countDocuments()).toBe(1);
  });

  it("applies coupon discounts on the server before creating the PaymentIntent", async () => {
    await Coupon.create({
      code: "SAVE10",
      discountType: "percentage",
      discountValue: 10,
      minimumOrderAmount: 0,
      active: true,
    });
    const gateway = createGateway();

    const result = await createOrderPaymentIntent(owner, checkoutKey, undefined, gateway, "save10");

    expect(result.amount).toBe(1845);
    expect(gateway.createPaymentIntent).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1845 }),
      expect.any(Object),
    );
    const order = await Order.findById(result.orderId);
    expect(order).toMatchObject({
      subtotalAmount: 20.5,
      discountAmount: 2.05,
      totalAmount: 18.45,
      couponCode: "SAVE10",
    });
  });

  it("rejects an empty cart before contacting Stripe", async () => {
    await Cart.deleteMany({ owner });
    const gateway = createGateway();

    await expect(createOrderPaymentIntent(owner, checkoutKey, undefined, gateway))
      .rejects.toMatchObject({ name: "CheckoutError", statusCode: 400 });
    expect(gateway.createPaymentIntent).not.toHaveBeenCalled();
  });

  it("rejects quantities exceeding current stock before contacting Stripe", async () => {
    await Cart.updateOne({ owner }, { $set: { "items.0.quantity": 6 } });
    const gateway = createGateway();

    await expect(createOrderPaymentIntent(owner, checkoutKey, undefined, gateway))
      .rejects.toMatchObject({ name: "CheckoutError", statusCode: 409 });
    expect(gateway.createPaymentIntent).not.toHaveBeenCalled();
  });

  it("rejects totals below Stripe's minimum before contacting Stripe", async () => {
    await Product.updateOne({ _id: productId }, { $set: { price: 0.2 } });
    const gateway = createGateway();

    await expect(createOrderPaymentIntent(owner, checkoutKey, undefined, gateway))
      .rejects.toMatchObject({ name: "CheckoutError", statusCode: 400 });
    expect(gateway.createPaymentIntent).not.toHaveBeenCalled();
  });

  it("does not persist an order when Stripe creation fails", async () => {
    const gateway = createGateway();
    jest.mocked(gateway.createPaymentIntent).mockRejectedValue(new Error("Stripe unavailable"));

    await expect(createOrderPaymentIntent(owner, checkoutKey, undefined, gateway))
      .rejects.toThrow("Stripe unavailable");
    expect(await Order.countDocuments()).toBe(0);
  });

  it("rejects invalid cart and checkout identities", async () => {
    const gateway = createGateway();

    await expect(createOrderPaymentIntent("invalid", checkoutKey, undefined, gateway))
      .rejects.toBeInstanceOf(CheckoutError);
    await expect(createOrderPaymentIntent(owner, "invalid", undefined, gateway))
      .rejects.toBeInstanceOf(CheckoutError);
    expect(gateway.createPaymentIntent).not.toHaveBeenCalled();
  });
});
