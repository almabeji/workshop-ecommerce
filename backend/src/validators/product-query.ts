import { z } from "zod";

const optionalNonNegativeNumber = z
  .string()
  .optional()
  .transform((value) => (value === undefined ? undefined : Number(value)))
  .pipe(z.number().finite().min(0).optional());

export const productListQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    category: z.string().trim().max(60).optional(),
    minPrice: optionalNonNegativeNumber,
    maxPrice: optionalNonNegativeNumber,
    sort: z.enum(["newest", "price-asc", "price-desc", "name-asc"]).default("newest"),
    page: z
      .string()
      .optional()
      .transform((value) => (value === undefined ? 1 : Number(value)))
      .pipe(z.number().int().min(1).max(10_000)),
    limit: z
      .string()
      .optional()
      .transform((value) => (value === undefined ? 12 : Number(value)))
      .pipe(z.number().int().min(1).max(50)),
  })
  .refine(
    (query) => query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice,
    { path: ["maxPrice"], message: "maxPrice must be greater than or equal to minPrice" },
  );
