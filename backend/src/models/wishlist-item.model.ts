import { Schema, model, type InferSchemaType } from "mongoose";

const wishlistItemSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  },
  { timestamps: true },
);

wishlistItemSchema.index({ user: 1, product: 1 }, { unique: true });

export type WishlistItemDocument = InferSchemaType<typeof wishlistItemSchema>;
export const WishlistItem = model<WishlistItemDocument>("WishlistItem", wishlistItemSchema);
