import { Router } from "express";
import {
  getProductById,
  listProductCategories,
  listProducts,
} from "../controllers/products.controller.js";

export const productsRouter = Router();

productsRouter.get("/", listProducts);
productsRouter.get("/categories", listProductCategories);
productsRouter.get("/:id", getProductById);
