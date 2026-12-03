import { Router } from "express";
import {
  addWishlistItem,
  listWishlist,
  removeWishlistItem,
} from "../controllers/wishlist.controller.js";
import { requireAuth } from "../middleware/require-auth.js";

export const wishlistRouter = Router();

wishlistRouter.use(requireAuth);
wishlistRouter.get("/", listWishlist);
wishlistRouter.post("/:productId", addWishlistItem);
wishlistRouter.delete("/:productId", removeWishlistItem);
