import { loadStripe } from "@stripe/stripe-js";

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const isConfigured = Boolean(
  publishableKey &&
    /^pk_(test|live)_/.test(publishableKey) &&
    !/replace_me|placeholder|your[_-]/i.test(publishableKey),
);

export const stripePromise = isConfigured ? loadStripe(publishableKey) : null;
export const isStripeConfigured = isConfigured;
