import { Schema, model, type InferSchemaType } from "mongoose";

const cartItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
  },
  { _id: false },
);

const cartSchema = new Schema(
  {
    owner: { type: String, required: true, trim: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

cartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type CartDocument = InferSchemaType<typeof cartSchema>;
export const Cart = model<CartDocument>("Cart", cartSchema);
