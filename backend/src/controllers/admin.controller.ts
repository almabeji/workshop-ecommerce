import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { User } from "../models/user.model.js";
import { Coupon } from "../models/coupon.model.js";

const stockSchema = z.object({
  stock: z.number().int().min(0).max(1_000_000),
}).strict();

const adminProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(2000),
  price: z.number().finite().min(0).max(1_000_000),
  category: z.string().trim().min(1).max(60),
  stock: z.number().int().min(0).max(1_000_000),
  image: z.string().url().max(2048),
  brand: z.string().trim().max(80).optional(),
  specifications: z.array(z.object({
    key: z.string().trim().min(1).max(60),
    value: z.string().trim().min(1).max(200),
  }).strict()).max(50).optional(),
  featured: z.boolean().optional(),
}).strict();
const adminProductUpdateSchema = adminProductSchema.partial().strict().refine(
  (product) => Object.keys(product).length > 0,
  { message: "At least one product field is required" },
);
const customerStatusSchema = z.object({ isActive: z.boolean() }).strict();
const fulfillmentStatusSchema = z.object({
  fulfillmentStatus: z.enum(["processing", "shipped", "delivered"]),
}).strict();

const adminCouponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.number().finite().positive().max(1_000_000),
  minimumOrderAmount: z.number().finite().min(0).max(1_000_000).default(0),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  active: z.boolean().default(true),
}).strict().refine(
  (coupon) => coupon.discountType !== "percentage" || coupon.discountValue <= 100,
  { message: "Percentage discount cannot exceed 100", path: ["discountValue"] },
).refine(
  (coupon) => !coupon.startsAt || !coupon.expiresAt || coupon.startsAt < coupon.expiresAt,
  { message: "Coupon start date must be before its expiration", path: ["expiresAt"] },
);

export async function getAdminDashboard(_request: Request, response: Response) {
  const [productCount, customerCount, orderCount, lowStockCount] = await Promise.all([
    Product.countDocuments(),
    User.countDocuments({ role: "customer" }),
    Order.countDocuments(),
    Product.countDocuments({ stock: { $lte: 5 } }),
  ]);
  response.json({
    data: {
      productCount,
      customerCount,
      orderCount,
      lowStockCount,
    },
  });
}

export async function listAdminProducts(request: Request, response: Response, next: NextFunction) {
  try {
    const parsedLimit = z.coerce.number().int().min(1).max(100).default(50)
      .safeParse(request.query.limit ?? 50);
    if (!parsedLimit.success) {
      response.status(400).json({ error: "Invalid product list limit" });
      return;
    }
    const products = await Product.find()
      .sort({ name: 1 })
      .limit(parsedLimit.data)
      .lean();
    response.json({ data: products });
  } catch (error) {
    next(error);
  }
}

export async function createAdminProduct(request: Request, response: Response, next: NextFunction) {
  const parsed = adminProductSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid product details", details: parsed.error.issues });
    return;
  }
  try {
    const product = await Product.create(parsed.data);
    response.status(201).json({ data: product });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminProductStock(request: Request, response: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(request.params.productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  const parsed = stockSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid stock quantity" });
    return;
  }
  try {
    const product = await Product.findByIdAndUpdate(
      request.params.productId,
      { $set: { stock: parsed.data.stock } },
      { new: true, runValidators: true },
    ).lean();
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    response.json({ data: product });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminProduct(request: Request, response: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(request.params.productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  const parsed = adminProductUpdateSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid product details", details: parsed.error.issues });
    return;
  }
  try {
    const product = await Product.findByIdAndUpdate(
      request.params.productId,
      { $set: parsed.data },
      { new: true, runValidators: true },
    ).lean();
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    response.json({ data: product });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminProduct(request: Request, response: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(request.params.productId)) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }
  try {
    const product = await Product.findById(request.params.productId).select("_id").lean();
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    if (await Order.exists({ "items.productId": product._id })) {
      response.status(409).json({ error: "Product is referenced by an order and cannot be deleted" });
      return;
    }
    await Product.deleteOne({ _id: product._id });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}

export async function listAdminOrders(_request: Request, response: Response, next: NextFunction) {
  try {
    const orders = await Order.find()
      .select("user items totalAmount status fulfillmentStatus createdAt updatedAt")
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    response.json({
      data: orders.map((order) => ({
        ...order,
        fulfillmentStatus: order.fulfillmentStatus ?? "unfulfilled",
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminOrderFulfillment(request: Request, response: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(request.params.orderId)) {
    response.status(400).json({ error: "Invalid order ID" });
    return;
  }
  const parsed = fulfillmentStatusSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid fulfillment status" });
    return;
  }
  try {
    const order = await Order.findById(request.params.orderId);
    if (!order) {
      response.status(404).json({ error: "Order not found" });
      return;
    }
    if (order.status !== "paid") {
      response.status(409).json({ error: "Only paid orders can be fulfilled" });
      return;
    }
    const allowedNextStatus: Record<string, string> = {
      unfulfilled: "processing",
      processing: "shipped",
      shipped: "delivered",
    };
    if (allowedNextStatus[order.fulfillmentStatus] !== parsed.data.fulfillmentStatus) {
      response.status(409).json({ error: "Fulfillment status must advance one step at a time" });
      return;
    }
    order.fulfillmentStatus = parsed.data.fulfillmentStatus;
    await order.save();
    response.json({
      data: {
        _id: order.id,
        status: order.status,
        fulfillmentStatus: order.fulfillmentStatus,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCustomers(_request: Request, response: Response, next: NextFunction) {
  try {
    const customers = await User.find({ role: "customer" })
      .select("name email role isActive createdAt")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    response.json({ data: customers });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminCustomerStatus(request: Request, response: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(request.params.customerId)) {
    response.status(400).json({ error: "Invalid customer ID" });
    return;
  }
  const parsed = customerStatusSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid customer status" });
    return;
  }
  try {
    const customer = await User.findOneAndUpdate(
      { _id: request.params.customerId, role: "customer" },
      { $set: { isActive: parsed.data.isActive } },
      { new: true, runValidators: true },
    ).select("name email role isActive createdAt").lean();
    if (!customer) {
      response.status(404).json({ error: "Customer not found" });
      return;
    }
    response.json({ data: customer });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCoupons(_request: Request, response: Response, next: NextFunction) {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 }).limit(100).lean();
    response.json({ data: coupons });
  } catch (error) {
    next(error);
  }
}

export async function createAdminCoupon(request: Request, response: Response, next: NextFunction) {
  const parsed = adminCouponSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid coupon details", details: parsed.error.issues });
    return;
  }
  try {
    const coupon = await Coupon.create({
      ...parsed.data,
      ...(parsed.data.startsAt ? { startsAt: new Date(parsed.data.startsAt) } : {}),
      ...(parsed.data.expiresAt ? { expiresAt: new Date(parsed.data.expiresAt) } : {}),
    });
    response.status(201).json({ data: coupon });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      response.status(409).json({ error: "Coupon code already exists" });
      return;
    }
    next(error);
  }
}
