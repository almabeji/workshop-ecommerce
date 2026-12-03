import { Router } from "express";
import {
  createPaymentIntent,
  getCheckoutStatus,
  listMyOrders,
  quoteOrder,
} from "../controllers/orders.controller.js";
import { optionalAuth } from "../middleware/optional-auth.js";
import { requireAuth } from "../middleware/require-auth.js";

export const ordersRouter = Router();

ordersRouter.post("/payment-intent", optionalAuth, createPaymentIntent);
ordersRouter.post("/quote", quoteOrder);
ordersRouter.get("/:orderId/checkout-status", getCheckoutStatus);
ordersRouter.get("/mine", requireAuth, listMyOrders);
