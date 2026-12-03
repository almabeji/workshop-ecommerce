import { Schema, model, type InferSchemaType } from "mongoose";

const specificationsSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, trim: true, index: true },
    stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
    image: { type: String, required: true, trim: true },
    brand: { type: String, trim: true },
    specifications: { type: [specificationsSchema], default: [] },
    featured: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

productSchema.index({ name: "text", description: "text", category: "text" });

export type ProductDocument = InferSchemaType<typeof productSchema>;
export const Product = model<ProductDocument>("Product", productSchema);
