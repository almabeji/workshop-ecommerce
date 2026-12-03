import Stripe from "stripe";

export interface StripePaymentGateway {
  createPaymentIntent(
    params: Stripe.PaymentIntentCreateParams,
    options: Stripe.RequestOptions,
  ): Promise<Pick<Stripe.PaymentIntent, "id" | "client_secret">>;
  retrievePaymentIntent(id: string): Promise<Pick<Stripe.PaymentIntent, "id" | "client_secret">>;
  cancelPaymentIntent(id: string): Promise<unknown>;
}

let stripe: Stripe | undefined;

export class StripeConfigurationError extends Error {
  constructor() {
    super("Stripe is not configured");
    this.name = "StripeConfigurationError";
  }
}

export class StripeWebhookConfigurationError extends Error {
  constructor() {
    super("Stripe webhook is not configured");
    this.name = "StripeWebhookConfigurationError";
  }
}

export class StripeWebhookSignatureError extends Error {
  constructor() {
    super("Stripe webhook signature is invalid");
    this.name = "StripeWebhookSignatureError";
  }
}

function getStripe(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (
    !secretKey ||
    !/^sk_(test|live)_/.test(secretKey) ||
    /replace_me|placeholder|your[_-]/i.test(secretKey)
  ) {
    throw new StripeConfigurationError();
  }
  stripe ??= new Stripe(secretKey);
  return stripe;
}

export function getStripeGateway(): StripePaymentGateway {
  const client = getStripe();
  return {
    createPaymentIntent: (params, options) => client.paymentIntents.create(params, options),
    retrievePaymentIntent: (id) => client.paymentIntents.retrieve(id),
    cancelPaymentIntent: (id) => client.paymentIntents.cancel(id),
  };
}

export function verifyStripeWebhookEvent(payload: Buffer, signature: string): Stripe.Event {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret || !/^whsec_/.test(webhookSecret) || /replace_me|placeholder|your[_-]/i.test(webhookSecret)) {
    throw new StripeWebhookConfigurationError();
  }
  try {
    return getStripe().webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
      throw new StripeWebhookSignatureError();
    }
    throw error;
  }
}
