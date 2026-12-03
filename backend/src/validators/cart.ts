import { z } from "zod";

export const cartOwnerSchema = z.string().uuid();
export const cartItemParamsSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product ID"),
});
export const addCartItemSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product ID"),
  quantity: z.number().int().min(1).max(99).default(1),
});
export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(99),
});
