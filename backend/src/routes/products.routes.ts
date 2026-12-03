import { Router } from "express";
import {
  getProductById,
  listProductCategories,
  listProducts,
} from "../controllers/products.controller.js";
import { createProductReview, listProductReviews } from "../controllers/reviews.controller.js";
import { requireAuth } from "../middleware/require-auth.js";

export const productsRouter = Router();

productsRouter.get("/", listProducts);
productsRouter.get("/categories", listProductCategories);
productsRouter.get("/:productId/reviews", listProductReviews);
productsRouter.post("/:productId/reviews", requireAuth, createProductReview);
productsRouter.get("/:id", getProductById);
