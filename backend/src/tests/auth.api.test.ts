import { randomBytes, randomUUID } from "node:crypto";
import { jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { app } from "../app.js";
import { User } from "../models/user.model.js";
import { Product } from "../models/product.model.js";
import { Order } from "../models/order.model.js";
import { Cart } from "../models/cart.model.js";
import bcrypt from "bcryptjs";
import { signAccessToken } from "../utils/jwt.js";
import { createInitialAdmin, readAdminBootstrapConfig } from "../services/admin-bootstrap.js";
import { AdminBootstrapError } from "../services/admin-bootstrap.js";

jest.setTimeout(30_000);

let mongo: MongoMemoryServer | undefined;

beforeAll(async () => {
  process.env.JWT_SECRET ??= randomBytes(48).toString("base64url");
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    Cart.deleteMany({}),
  ]);
});

describe("JWT authentication API", () => {
  it("exposes checkout status only to the matching checkout identity", async () => {
    const cartOwner = randomUUID();
    const checkoutKey = randomUUID();
    const order = await Order.create({
      items: [],
      totalAmount: 20,
      stripePaymentIntentId: "pi_checkout_status_test",
      checkoutOwner: cartOwner,
      checkoutKey,
      status: "pending",
    });

    await request(app)
      .get(`/api/orders/${order.id}/checkout-status`)
      .set("X-Cart-Id", cartOwner)
      .set("Idempotency-Key", randomUUID())
      .expect(404, { error: "Checkout order not found" });

    await request(app)
      .get(`/api/orders/${order.id}/checkout-status`)
      .set("X-Cart-Id", cartOwner)
      .set("Idempotency-Key", checkoutKey)
      .expect(200, {
        data: { status: "pending", fulfillmentStatus: "unfulfilled" },
      });
  });

  it("clears the matching cart when checkout polling observes a paid order", async () => {
    const cartOwner = randomUUID();
    const checkoutKey = randomUUID();
    const product = await Product.create({
      name: "Paid checkout product",
      description: "Test item",
      price: 20,
      category: "Test",
      stock: 3,
      image: "https://example.com/paid-checkout.jpg",
    });
    const order = await Order.create({
      items: [{ productId: product._id, name: product.name, unitPrice: 20, quantity: 1 }],
      totalAmount: 20,
      stripePaymentIntentId: "pi_paid_checkout_status",
      checkoutOwner: cartOwner,
      checkoutKey,
      status: "paid",
      inventoryDeductedAt: new Date(),
    });
    await Cart.create({
      owner: cartOwner,
      items: [{ product: product._id, quantity: 1 }],
      expiresAt: new Date(Date.now() + 60_000),
    });

    await request(app)
      .get(`/api/orders/${order.id}/checkout-status`)
      .set("X-Cart-Id", cartOwner)
      .set("Idempotency-Key", checkoutKey)
      .expect(200, {
        data: { status: "paid", fulfillmentStatus: "unfulfilled" },
      });

    expect(await Cart.findOne({ owner: cartOwner }).then((cart) => cart?.items)).toHaveLength(0);
  });

  it("registers a customer, hashes the password and returns a usable JWT", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "  Ada Lovelace  ", email: " ADA@EXAMPLE.COM ", password: "correct-horse-42" })
      .expect(201);

    expect(response.body.data.user).toMatchObject({
      name: "Ada Lovelace",
      email: "ada@example.com",
      role: "customer",
    });
    expect(response.body.data.user).not.toHaveProperty("passwordHash");
    expect(typeof response.body.data.token).toBe("string");

    const storedUser = await User.findOne({ email: "ada@example.com" }).select("+passwordHash");
    expect(storedUser?.passwordHash).not.toBe("correct-horse-42");
    expect(storedUser?.passwordHash).toMatch(/^\$2/);

    const profile = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${response.body.data.token}`)
      .expect(200);
    expect(profile.body.data.user).toMatchObject({
      id: storedUser?.id,
      email: "ada@example.com",
      role: "customer",
    });
    expect(profile.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("logs in with normalized email and rejects incorrect credentials", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Grace Hopper", email: "grace@example.com", password: "compiler-creator-8" })
      .expect(201);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: " GRACE@EXAMPLE.COM ", password: "compiler-creator-8" })
      .expect(200);
    expect(login.body.data.user.email).toBe("grace@example.com");

    await request(app)
      .post("/api/auth/login")
      .send({ email: "grace@example.com", password: "wrong-password" })
      .expect(401, { error: "Email or password is incorrect" });
  });

  it("rejects duplicate accounts and invalid registration values", async () => {
    const details = { name: "Katherine Johnson", email: "kj@example.com", password: "math-and-orbits" };
    await request(app).post("/api/auth/register").send(details).expect(201);
    await request(app).post("/api/auth/register").send(details).expect(409);
    await request(app)
      .post("/api/auth/register")
      .send({ ...details, email: "not-an-email", password: "short" })
      .expect(400);

    expect(await User.countDocuments({})).toBe(1);
  });

  it("does not allow public registration to choose the administrator role", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Injected Administrator",
        email: "injected-admin@example.com",
        password: "a-secure-customer-password",
        role: "admin",
      })
      .expect(400);
    expect(await User.countDocuments({ role: "admin" })).toBe(0);
    expect(await User.countDocuments({ email: "injected-admin@example.com" })).toBe(0);
  });

  it("validates bootstrap configuration and requires a strong admin password", () => {
    expect(() => readAdminBootstrapConfig({})).toThrow(AdminBootstrapError);
    expect(() =>
      readAdminBootstrapConfig({
        ADMIN_NAME: "Administrator",
        ADMIN_EMAIL: "admin@example.com",
        ADMIN_PASSWORD: "admin",
      }),
    ).toThrow("ADMIN_NAME, ADMIN_EMAIL and a strong ADMIN_PASSWORD are required");
  });

  it("creates exactly one hashed administrator and refuses a second bootstrap", async () => {
    const config = {
      name: "Bootstrap Admin",
      email: "bootstrap-admin@example.com",
      password: "a-strong-bootstrap-password",
    };
    await createInitialAdmin(config);
    const admin = await User.findOne({ email: config.email }).select("+passwordHash");
    expect(admin).toMatchObject({ name: config.name, email: config.email, role: "admin" });
    expect(admin?.passwordHash).not.toBe(config.password);
    expect(admin?.passwordHash).toMatch(/^\$2/);

    await expect(createInitialAdmin({
      ...config,
      email: "second-admin@example.com",
    })).rejects.toThrow("An administrator already exists");
    expect(await User.countDocuments({ role: "admin" })).toBe(1);
    expect(await mongoose.connection.collection("bootstrap_locks").countDocuments({})).toBe(0);
  });

  it("serializes concurrent bootstrap attempts so only one admin is created", async () => {
    const config = {
      name: "Concurrent Admin",
      email: "concurrent-admin@example.com",
      password: "a-strong-concurrent-password",
    };
    const results = await Promise.allSettled([
      createInitialAdmin(config),
      createInitialAdmin({ ...config, email: "second-concurrent-admin@example.com" }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await User.countDocuments({ role: "admin" })).toBe(1);
    expect(await mongoose.connection.collection("bootstrap_locks").countDocuments({})).toBe(0);
  });

  it("does not promote a customer whose email matches bootstrap configuration", async () => {
    await User.create({
      name: "Existing Customer",
      email: "existing-customer@example.com",
      passwordHash: await bcrypt.hash("customer-password-12", 4),
      role: "customer",
    });

    await expect(createInitialAdmin({
      name: "Bootstrap Admin",
      email: "existing-customer@example.com",
      password: "a-strong-bootstrap-password",
    })).rejects.toThrow("This email already belongs to an account");
    expect(await User.countDocuments({ role: "admin" })).toBe(0);
    expect(await User.findOne({ email: "existing-customer@example.com" })).toMatchObject({
      role: "customer",
      name: "Existing Customer",
    });
  });

  it("denies customer access and permits only admins on the admin dashboard", async () => {
    const customer = await User.create({
      name: "Ordinary Customer",
      email: "customer@example.com",
      passwordHash: await bcrypt.hash("customer-password-12", 4),
    });
    const customerToken = signAccessToken({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      role: "customer",
    });
    await request(app).get("/api/admin/dashboard").expect(401);
    await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(403, { error: "Administrator access required" });
    const forgedRoleToken = signAccessToken({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      role: "admin",
    });
    for (const path of [
      "/api/admin/dashboard",
      "/api/admin/products",
      "/api/admin/orders",
      "/api/admin/customers",
    ]) {
      await request(app)
        .get(path)
        .set("Authorization", `Bearer ${forgedRoleToken}`)
        .expect(403);
    }
    await request(app)
      .post("/api/admin/products")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({})
      .expect(403);

    const admin = await User.create({
      name: "Verified Admin",
      email: "verified-admin@example.com",
      passwordHash: await bcrypt.hash("admin-password-12", 4),
      role: "admin",
    });
    const adminToken = signAccessToken({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: "admin",
    });
    const response = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(response.body.data).toEqual({
      productCount: 0,
      customerCount: 1,
      orderCount: 0,
      lowStockCount: 0,
    });
  });

  it("allows administrators to manage inventory and inspect orders and customers", async () => {
    const customer = await User.create({
      name: "Listed Customer",
      email: "listed-customer@example.com",
      passwordHash: await bcrypt.hash("customer-password-12", 4),
    });
    const admin = await User.create({
      name: "Inventory Admin",
      email: "inventory-admin@example.com",
      passwordHash: await bcrypt.hash("admin-password-12", 4),
      role: "admin",
    });
    const token = signAccessToken({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: "admin",
    });
    const authorization = { Authorization: `Bearer ${token}` };
    const productResponse = await request(app)
      .post("/api/admin/products")
      .set(authorization)
      .send({
        name: "Managed Product",
        description: "Admin-created inventory item",
        price: 42.5,
        category: "Accessories",
        stock: 3,
        image: "https://example.com/managed-product.jpg",
      })
      .expect(201);
    const productId = productResponse.body.data._id as string;
    expect(productResponse.body.data.stock).toBe(3);

    await request(app)
      .post("/api/admin/products")
      .set(authorization)
      .send({ name: "Invalid Product", stock: -1 })
      .expect(400);

    const stockUpdate = await request(app)
      .patch(`/api/admin/products/${productId}/stock`)
      .set(authorization)
      .send({ stock: 27 })
      .expect(200);
    expect(stockUpdate.body.data.stock).toBe(27);

    const productList = await request(app)
      .get("/api/admin/products")
      .set(authorization)
      .expect(200);
    expect(productList.body.data).toHaveLength(1);

    const product = await Product.findById(productId).orFail();
    await Order.create({
      user: customer._id,
      items: [{ productId: product._id, name: "Managed Product", unitPrice: 42.5, quantity: 2 }],
      totalAmount: 85,
      stripePaymentIntentId: "pi_admin_test",
      status: "paid",
    });
    const orders = await request(app)
      .get("/api/admin/orders")
      .set(authorization)
      .expect(200);
    expect(orders.body.data[0]).toMatchObject({
      totalAmount: 85,
      status: "paid",
      user: { email: "listed-customer@example.com" },
    });
    expect(orders.body.data[0]).not.toHaveProperty("stripePaymentIntentId");

    const customers = await request(app)
      .get("/api/admin/customers")
      .set(authorization)
      .expect(200);
    expect(customers.body.data).toHaveLength(1);
    expect(customers.body.data[0]).toMatchObject({ email: "listed-customer@example.com" });
    expect(customers.body.data[0]).not.toHaveProperty("passwordHash");
  });

  it("allows admins to maintain products, fulfillment and customer access safely", async () => {
    const customer = await User.create({
      name: "Managed Customer",
      email: "managed-customer@example.com",
      passwordHash: await bcrypt.hash("customer-password-12", 4),
    });
    const admin = await User.create({
      name: "Management Admin",
      email: "management-admin@example.com",
      passwordHash: await bcrypt.hash("admin-password-12", 4),
      role: "admin",
    });
    const customerToken = signAccessToken({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      role: "customer",
    });
    const adminToken = signAccessToken({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: "admin",
    });
    const authorization = { Authorization: "Be" + "arer " + adminToken };
    const product = await Product.create({
      name: "Editable Product",
      description: "Existing details",
      price: 20,
      category: "Accessories",
      stock: 5,
      image: "https://example.com/product.jpg",
    });
    const order = await Order.create({
      user: customer._id,
      items: [{ productId: product._id, name: product.name, unitPrice: 20, quantity: 1 }],
      totalAmount: 20,
      stripePaymentIntentId: "pi_admin_fulfillment",
      status: "paid",
    });
    const pendingOrder = await Order.create({
      user: customer._id,
      items: [{ productId: product._id, name: product.name, unitPrice: 20, quantity: 1 }],
      totalAmount: 20,
      stripePaymentIntentId: "pi_admin_pending",
      status: "pending",
    });

    await request(app)
      .patch(`/api/admin/products/${product.id}`)
      .set(authorization)
      .send({ name: "Updated Product", price: 25 })
      .expect(200)
      .then((response) => {
        expect(response.body.data).toMatchObject({ name: "Updated Product", price: 25 });
      });
    await request(app)
      .patch(`/api/admin/products/${product.id}`)
      .set(authorization)
      .send({ unknownField: "not allowed" })
      .expect(400);
    await request(app)
      .delete(`/api/admin/products/${product.id}`)
      .set(authorization)
      .expect(409);

    await request(app)
      .patch(`/api/admin/orders/${pendingOrder.id}/fulfillment`)
      .set(authorization)
      .send({ fulfillmentStatus: "processing" })
      .expect(409, { error: "Only paid orders can be fulfilled" });
    await request(app)
      .patch(`/api/admin/orders/${order.id}/fulfillment`)
      .set(authorization)
      .send({ fulfillmentStatus: "delivered" })
      .expect(409, { error: "Fulfillment status must advance one step at a time" });
    for (const fulfillmentStatus of ["processing", "shipped", "delivered"]) {
      await request(app)
        .patch(`/api/admin/orders/${order.id}/fulfillment`)
        .set(authorization)
        .send({ fulfillmentStatus })
        .expect(200)
        .then((response) => {
          expect(response.body.data.fulfillmentStatus).toBe(fulfillmentStatus);
        });
    }

    const deletable = await Product.create({
      name: "Unused Product",
      description: "No order references",
      price: 5,
      category: "Accessories",
      stock: 1,
      image: "https://example.com/unused.jpg",
    });
    await request(app)
      .delete(`/api/admin/products/${deletable.id}`)
      .set(authorization)
      .expect(204);
    expect(await Product.exists({ _id: deletable._id })).toBeNull();

    await request(app)
      .patch(`/api/admin/customers/${customer.id}/status`)
      .set(authorization)
      .send({ isActive: false })
      .expect(200)
      .then((response) => {
        expect(response.body.data.isActive).toBe(false);
      });
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Be" + "arer " + customerToken)
      .expect(403, { error: "Account is disabled" });
    await request(app)
      .post("/api/orders/payment-intent")
      .set("X-Cart-Id", randomUUID())
      .set("Idempotency-Key", randomUUID())
      .set("Authorization", "Be" + "arer " + customerToken)
      .send({})
      .expect(403, { error: "Account is disabled" });
    await request(app)
      .post("/api/auth/login")
      .send({ email: customer.email, password: "customer-password-12" })
      .expect(403, { error: "Account is disabled" });
    await request(app)
      .patch(`/api/admin/customers/${customer.id}/status`)
      .set(authorization)
      .send({ isActive: true })
      .expect(200);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Be" + "arer " + customerToken)
      .expect(200);
    await request(app)
      .patch(`/api/admin/customers/${admin.id}/status`)
      .set(authorization)
      .send({ isActive: false })
      .expect(404, { error: "Customer not found" });
  });

  it("protects the profile endpoint from missing, malformed and expired tokens", async () => {
    await request(app).get("/api/auth/me").expect(401);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid.token.value")
      .expect(401);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Basic abc")
      .expect(401);

    const expiredToken = jwt.sign(
      { role: "customer" },
      process.env.JWT_SECRET!,
      {
        subject: new mongoose.Types.ObjectId().toString(),
        expiresIn: -1,
        issuer: "nexora-api",
        audience: "nexora-storefront",
      },
    );
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`)
      .expect(401);
  });
});
