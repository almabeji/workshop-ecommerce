import { Schema, model, type InferSchemaType } from "mongoose";

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 3, maxlength: 32 },
    discountType: { type: String, enum: ["percentage", "fixed"], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minimumOrderAmount: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true, index: true },
    startsAt: { type: Date },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

export type CouponDocument = InferSchemaType<typeof couponSchema>;
export const Coupon = model<CouponDocument>("Coupon", couponSchema);
