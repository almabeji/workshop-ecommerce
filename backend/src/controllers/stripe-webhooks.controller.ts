import type { NextFunction, Request, Response } from "express";
import {
  StripeConfigurationError,
  StripeWebhookConfigurationError,
  StripeWebhookSignatureError,
  verifyStripeWebhookEvent,
} from "../services/stripe.js";
import { processStripeWebhookEvent } from "../services/stripe-webhooks.js";

export async function handleStripeWebhook(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const signature = request.header("stripe-signature");
  if (!signature || !Buffer.isBuffer(request.body)) {
    response.status(400).json({ error: "A signed Stripe webhook payload is required" });
    return;
  }

  try {
    const event = verifyStripeWebhookEvent(request.body, signature);
    const result = await processStripeWebhookEvent(event);
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof StripeConfigurationError || error instanceof StripeWebhookConfigurationError) {
      response.status(503).json({ error: "Stripe webhook is not configured" });
      return;
    }
    if (error instanceof StripeWebhookSignatureError) {
      response.status(400).json({ error: "Invalid Stripe webhook signature" });
      return;
    }
    next(error);
  }
}
