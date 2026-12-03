import { Schema, model, type InferSchemaType } from "mongoose";

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    sourceEventId: { type: String, required: true, unique: true, trim: true },
    type: { type: String, enum: ["order_paid", "order_failed", "order_cancelled"], required: true },
    message: { type: String, required: true, trim: true, maxlength: 240 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type NotificationDocument = InferSchemaType<typeof notificationSchema>;
export const Notification = model<NotificationDocument>("Notification", notificationSchema);
