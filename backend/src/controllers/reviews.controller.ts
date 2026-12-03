import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { Review } from "../models/review.model.js";

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1000),
}).strict();

export async function listProductReviews(request: Request, response: Response, next: NextFunction) {
  const productId = request.params.productId;
  if (typeof productId !== "string" || !mongoose.isValidObjectId(productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  try {
    const reviews = await Review.find({ product: productId })
      .select("rating comment createdAt")
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const summary = await Review.aggregate([
      { $match: { product: new mongoose.Types.ObjectId(productId) } },
      { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    response.json({
      data: reviews,
      summary: { average: summary[0]?.average || 0, count: summary[0]?.count || 0 },
    });
  } catch (error) {
    next(error);
  }
}

export async function createProductReview(request: Request, response: Response, next: NextFunction) {
  if (!request.authUser) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  const productId = request.params.productId;
  if (typeof productId !== "string" || !mongoose.isValidObjectId(productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  const parsed = reviewSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Review rating and comment are invalid" });
    return;
  }
  try {
    const product = await Product.findById(productId).select("_id");
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    const hasPaidPurchase = await Order.exists({
      user: new mongoose.Types.ObjectId(request.authUser.id),
      status: "paid",
      "items.productId": product._id,
    });
    if (!hasPaidPurchase) {
      response.status(403).json({ error: "A paid purchase is required to review this product" });
      return;
    }
    const review = await Review.create({
      product: product._id,
      user: new mongoose.Types.ObjectId(request.authUser.id),
      ...parsed.data,
    });
    response.status(201).json({ data: { id: review.id, rating: review.rating, comment: review.comment } });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      response.status(409).json({ error: "You have already reviewed this product" });
      return;
    }
    next(error);
  }
}
