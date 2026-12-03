import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { app } from "../app.js";

const originalStripeKey = process.env.STRIPE_SECRET_KEY;

afterEach(() => {
  if (originalStripeKey === undefined) {
    delete process.env.STRIPE_SECRET_KEY;
  } else {
    process.env.STRIPE_SECRET_KEY = originalStripeKey;
  }
});

describe("order checkout API", () => {
  it("reports an unavailable payment service for a missing Stripe key", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const response = await request(app)
      .post("/api/orders/payment-intent")
      .set("X-Cart-Id", randomUUID())
      .set("Idempotency-Key", randomUUID())
      .send({})
      .expect(503);

    expect(response.body).toEqual({ error: "Online payment is not available" });
  });

  it("rejects the example placeholder key without contacting Stripe", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_replace_me";
    await request(app)
      .post("/api/orders/payment-intent")
      .set("X-Cart-Id", randomUUID())
      .set("Idempotency-Key", randomUUID())
      .send({})
      .expect(503);
  });

  it("validates checkout identity headers before requiring Stripe configuration", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const response = await request(app)
      .post("/api/orders/payment-intent")
      .set("X-Cart-Id", "invalid")
      .set("Idempotency-Key", randomUUID())
      .send({})
      .expect(400);

    expect(response.body.error).toMatch(/X-Cart-Id and Idempotency-Key/);
  });
});
