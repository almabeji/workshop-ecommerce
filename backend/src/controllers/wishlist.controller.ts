import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { Product } from "../models/product.model.js";
import { WishlistItem } from "../models/wishlist-item.model.js";

function getUserId(request: Request): mongoose.Types.ObjectId | null {
  return request.authUser ? new mongoose.Types.ObjectId(request.authUser.id) : null;
}

export async function listWishlist(request: Request, response: Response, next: NextFunction) {
  const userId = getUserId(request);
  if (!userId) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  try {
    const items = await WishlistItem.find({ user: userId })
      .populate("product")
      .sort({ createdAt: -1 })
      .lean();
    response.json({ data: items.flatMap((item) => item.product ? [item.product] : []) });
  } catch (error) {
    next(error);
  }
}

export async function addWishlistItem(request: Request, response: Response, next: NextFunction) {
  const userId = getUserId(request);
  if (!userId) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  const productId = request.params.productId;
  if (typeof productId !== "string" || !mongoose.isValidObjectId(productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  try {
    const product = await Product.findById(productId).lean();
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    await WishlistItem.updateOne(
      { user: userId, product: product._id },
      { $setOnInsert: { user: userId, product: product._id } },
      { upsert: true },
    );
    response.status(200).json({ data: product });
  } catch (error) {
    next(error);
  }
}

export async function removeWishlistItem(request: Request, response: Response, next: NextFunction) {
  const userId = getUserId(request);
  if (!userId) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  const productId = request.params.productId;
  if (typeof productId !== "string" || !mongoose.isValidObjectId(productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  try {
    const result = await WishlistItem.deleteOne({
      user: userId,
      product: new mongoose.Types.ObjectId(productId),
    });
    if (!result.deletedCount) {
      response.status(404).json({ error: "Wishlist item not found" });
      return;
    }
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}
