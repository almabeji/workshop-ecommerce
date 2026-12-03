import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { Product } from "../models/product.model.js";
import { productListQuerySchema } from "../validators/product-query.js";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listProducts(request: Request, response: Response, next: NextFunction) {
  const parsed = productListQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: "Invalid product query",
      details: parsed.error.issues.map(({ path, message }) => ({ field: path.join("."), message })),
    });
    return;
  }

  try {
    const { search, category, minPrice, maxPrice, sort, page, limit } = parsed.data;
    const filter: Record<string, unknown> = {};

    if (category) filter.category = new RegExp(`^${escapeRegex(category)}$`, "i");
    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: expression }, { description: expression }, { category: expression }, { brand: expression }];
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {
        ...(minPrice === undefined ? {} : { $gte: minPrice }),
        ...(maxPrice === undefined ? {} : { $lte: maxPrice }),
      };
    }

    const sortOptions = {
      newest: { createdAt: -1 as const },
      "price-asc": { price: 1 as const, _id: 1 as const },
      "price-desc": { price: -1 as const, _id: 1 as const },
      "name-asc": { name: 1 as const, _id: 1 as const },
    };
    const skip = (page - 1) * limit;
    const [products, total] = await Promise.all([
      Product.find(filter).sort(sortOptions[sort]).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    response.json({
      data: products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listProductCategories(_request: Request, response: Response, next: NextFunction) {
  try {
    const categories = await Product.distinct("category", { category: { $type: "string", $ne: "" } });
    response.json({ data: categories.sort((a, b) => a.localeCompare(b)) });
  } catch (error) {
    next(error);
  }
}

export async function getProductById(request: Request, response: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }

  try {
    const product = await Product.findById(request.params.id).lean();
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    response.json({ data: product });
  } catch (error) {
    next(error);
  }
}
