import { Schema, model, type InferSchemaType } from "mongoose";

const stripeWebhookEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    type: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

export type StripeWebhookEventDocument = InferSchemaType<typeof stripeWebhookEventSchema>;
export const StripeWebhookEvent = model<StripeWebhookEventDocument>(
  "StripeWebhookEvent",
  stripeWebhookEventSchema,
);
