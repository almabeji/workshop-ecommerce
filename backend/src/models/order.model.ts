import { Schema, model, type InferSchemaType } from "mongoose";

const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true, trim: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    items: { type: [orderItemSchema], required: true },
    subtotalAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, trim: true, uppercase: true },
    totalAmount: { type: Number, required: true, min: 0 },
    stripePaymentIntentId: { type: String, required: true, unique: true, trim: true },
    checkoutKey: { type: String, trim: true, select: false },
    checkoutOwner: { type: String, trim: true, select: false },
    inventoryDeductedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled"],
      default: "pending",
      index: true,
    },
    fulfillmentStatus: {
      type: String,
      enum: ["unfulfilled", "processing", "shipped", "delivered"],
      default: "unfulfilled",
      index: true,
    },
  },
  { timestamps: true },
);

orderSchema.index({ checkoutOwner: 1, checkoutKey: 1 }, { unique: true, sparse: true });

export type OrderDocument = InferSchemaType<typeof orderSchema>;
export const Order = model<OrderDocument>("Order", orderSchema);
