import { Router } from "express";
import {
  createAdminProduct,
  deleteAdminProduct,
  createAdminCoupon,
  getAdminDashboard,
  listAdminCustomers,
  listAdminCoupons,
  listAdminOrders,
  listAdminProducts,
  updateAdminProductStock,
  updateAdminProduct,
  updateAdminCustomerStatus,
  updateAdminOrderFulfillment,
} from "../controllers/admin.controller.js";
import { requireAdmin } from "../middleware/require-admin.js";
import { requireAuth } from "../middleware/require-auth.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);
adminRouter.get("/dashboard", getAdminDashboard);
adminRouter.get("/products", listAdminProducts);
adminRouter.post("/products", createAdminProduct);
adminRouter.patch("/products/:productId", updateAdminProduct);
adminRouter.delete("/products/:productId", deleteAdminProduct);
adminRouter.patch("/products/:productId/stock", updateAdminProductStock);
adminRouter.get("/orders", listAdminOrders);
adminRouter.patch("/orders/:orderId/fulfillment", updateAdminOrderFulfillment);
adminRouter.get("/customers", listAdminCustomers);
adminRouter.patch("/customers/:customerId/status", updateAdminCustomerStatus);
adminRouter.get("/coupons", listAdminCoupons);
adminRouter.post("/coupons", createAdminCoupon);
