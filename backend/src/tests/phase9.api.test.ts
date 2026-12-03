import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import bcrypt from "bcryptjs";
import request from "supertest";
import { app } from "../app.js";
import { Cart } from "../models/cart.model.js";
import { Coupon } from "../models/coupon.model.js";
import { Notification } from "../models/notification.model.js";
import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { Review } from "../models/review.model.js";
import { User } from "../models/user.model.js";
import { WishlistItem } from "../models/wishlist-item.model.js";
import { signAccessToken } from "../utils/jwt.js";

let mongo: MongoMemoryServer;
let customerId: mongoose.Types.ObjectId;
let adminId: mongoose.Types.ObjectId;
let productId: mongoose.Types.ObjectId;
let customerToken: string;
let adminToken: string;

beforeAll(async () => {
  process.env.JWT_SECRET ??= randomBytes(48).toString("base64url");
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    Cart.deleteMany({}),
    Coupon.deleteMany({}),
    Notification.deleteMany({}),
    Order.deleteMany({}),
    Product.deleteMany({}),
    Review.deleteMany({}),
    User.deleteMany({}),
    WishlistItem.deleteMany({}),
  ]);
  const [customer, admin, product] = await Promise.all([
    User.create({
      name: "Phase Nine Customer",
      email: "phase9-customer@example.com",
      passwordHash: await bcrypt.hash("phase-nine-password", 4),
    }),
    User.create({
      name: "Phase Nine Admin",
      email: "phase9-admin@example.com",
      passwordHash: await bcrypt.hash("phase-nine-admin-password", 4),
      role: "admin",
    }),
    Product.create({
      name: "Phase Nine Product",
      description: "Test product for phase nine",
      price: 100,
      category: "Testing",
      stock: 10,
      image: "https://example.com/phase9-product.jpg",
    }),
  ]);
  customerId = customer._id;
  adminId = admin._id;
  productId = product._id;
  customerToken = signAccessToken({
    id: customer.id,
    name: customer.name,
    email: customer.email,
    role: customer.role,
  });
  adminToken = signAccessToken({
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
  });
});

describe("Phase 9 customer features", () => {
  it("isolates wishlist items by authenticated customer", async () => {
    await request(app).get("/api/wishlist").expect(401);
    await request(app)
      .post(`/api/wishlist/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);
    await request(app)
      .post(`/api/wishlist/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);

    const list = await request(app)
      .get("/api/wishlist")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]._id).toBe(productId.toString());

    const otherCustomer = await User.create({
      name: "Other Customer",
      email: "other-phase9@example.com",
      passwordHash: "hashed-password",
    });
    const otherToken = signAccessToken({
      id: otherCustomer.id,
      name: otherCustomer.name,
      email: otherCustomer.email,
      role: otherCustomer.role,
    });
    const otherList = await request(app)
      .get("/api/wishlist")
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(200);
    expect(otherList.body.data).toHaveLength(0);

    await request(app)
      .delete(`/api/wishlist/${productId}`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(204);
    expect(await WishlistItem.countDocuments()).toBe(0);
  });

  it("allows one review only after a paid order containing the product", async () => {
    await request(app)
      .post(`/api/products/${productId}/reviews`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 5, comment: "Excellent produit" })
      .expect(403);

    await Order.create({
      user: customerId,
      items: [{ productId, name: "Phase Nine Product", unitPrice: 100, quantity: 1 }],
      subtotalAmount: 100,
      totalAmount: 100,
      stripePaymentIntentId: "pi_phase9_review",
      status: "paid",
    });

    await request(app)
      .post(`/api/products/${productId}/reviews`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 5, comment: "Excellent produit" })
      .expect(201);
    await request(app)
      .post(`/api/products/${productId}/reviews`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 4, comment: "Deuxième avis" })
      .expect(409);

    const reviews = await request(app)
      .get(`/api/products/${productId}/reviews`)
      .expect(200);
    expect(reviews.body.summary).toEqual({ average: 5, count: 1 });
    expect(reviews.body.data[0]).toMatchObject({ rating: 5, comment: "Excellent produit" });
  });

  it("tracks only the authenticated customer's orders", async () => {
    await Order.create({
      user: customerId,
      items: [{ productId, name: "Phase Nine Product", unitPrice: 100, quantity: 1 }],
      subtotalAmount: 100,
      totalAmount: 100,
      stripePaymentIntentId: "pi_phase9_customer",
      status: "pending",
    });
    await Order.create({
      user: adminId,
      items: [{ productId, name: "Phase Nine Product", unitPrice: 100, quantity: 1 }],
      subtotalAmount: 100,
      totalAmount: 100,
      stripePaymentIntentId: "pi_phase9_admin",
      status: "paid",
    });

    await request(app).get("/api/orders/mine").expect(401);
    const response = await request(app)
      .get("/api/orders/mine")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ status: "pending", totalAmount: 100 });
    expect(response.body.data[0]).not.toHaveProperty("stripePaymentIntentId");
  });

  it("isolates in-app notifications and marks them read", async () => {
    const order = await Order.create({
      user: customerId,
      items: [],
      totalAmount: 0,
      stripePaymentIntentId: "pi_phase9_notice",
      status: "paid",
    });
    const notification = await Notification.create({
      user: customerId,
      order: order._id,
      sourceEventId: "evt_phase9_notice",
      type: "order_paid",
      message: "Votre paiement est confirmé.",
    });

    await request(app).get("/api/notifications").expect(401);
    const response = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);
    expect(response.body.data).toHaveLength(1);

    await request(app)
      .patch(`/api/notifications/${notification.id}/read`)
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(200);
    expect(await Notification.findById(notification.id).then((value) => value?.readAt)).toBeInstanceOf(Date);
  });
});

describe("Phase 9 coupon management", () => {
  it("restricts coupon creation to administrators and applies discounts from server prices", async () => {
    await request(app)
      .post("/api/admin/coupons")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ code: "SAVE10", discountType: "percentage", discountValue: 10 })
      .expect(403);
    await request(app)
      .post("/api/admin/coupons")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: "TOO-MUCH", discountType: "percentage", discountValue: 101 })
      .expect(400);

    await request(app)
      .post("/api/admin/coupons")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: "SAVE10", discountType: "percentage", discountValue: 10 })
      .expect(201);
    await request(app)
      .post("/api/admin/coupons")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ code: "SAVE10", discountType: "percentage", discountValue: 10 })
      .expect(409);

    const cartOwner = "c0a80123-4567-489a-8abc-123456789abc";
    await Cart.create({
      owner: cartOwner,
      items: [{ product: productId, quantity: 2 }],
      expiresAt: new Date(Date.now() + 60_000),
    });
    const validQuote = await request(app)
      .post("/api/orders/quote")
      .set("X-Cart-Id", cartOwner)
      .send({ couponCode: "save10" })
      .expect(200);
    expect(validQuote.body.data).toMatchObject({
      subtotal: 200,
      discount: 20,
      total: 180,
      couponCode: "SAVE10",
    });
  });

  it("rejects expired coupons and coupons below their minimum order amount", async () => {
    const cartOwner = "c0a80123-4567-489a-8abc-123456789abc";
    await Cart.create({
      owner: cartOwner,
      items: [{ product: productId, quantity: 1 }],
      expiresAt: new Date(Date.now() + 60_000),
    });
    await Coupon.create([
      {
        code: "EXPIRED",
        discountType: "percentage",
        discountValue: 10,
        expiresAt: new Date(Date.now() - 60_000),
      },
      {
        code: "MINIMUM",
        discountType: "fixed",
        discountValue: 5,
        minimumOrderAmount: 200,
      },
    ]);

    for (const couponCode of ["EXPIRED", "MINIMUM", "NOTREAL"]) {
      await request(app)
        .post("/api/orders/quote")
        .set("X-Cart-Id", cartOwner)
        .send({ couponCode })
        .expect(400);
    }
  });
});
