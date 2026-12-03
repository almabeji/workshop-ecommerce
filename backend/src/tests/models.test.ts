import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { Product } from "../models/product.model.js";
import { Cart } from "../models/cart.model.js";
import { Order } from "../models/order.model.js";
import { User } from "../models/user.model.js";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    Product.deleteMany({}),
    Cart.deleteMany({}),
    Order.deleteMany({}),
    User.deleteMany({}),
  ]);
});

test("creates a valid product", async () => {
  const product = await Product.create({
    name: "Test Laptop",
    description: "Test description",
    price: 999,
    category: "Laptops",
    stock: 5,
    image: "https://example.com/laptop.jpg",
  });

  expect(product.name).toBe("Test Laptop");
  expect(product.stock).toBe(5);
});

test("rejects negative product price and stock", async () => {
  await expect(
    Product.create({
      name: "Invalid",
      description: "Invalid product",
      price: -1,
      category: "Laptops",
      stock: -2,
      image: "https://example.com/invalid.jpg",
    }),
  ).rejects.toThrow();
});

test("creates a cart with a valid quantity and future expiration", async () => {
  const product = await Product.create({
    name: "Mouse",
    description: "Test mouse",
    price: 40,
    category: "Peripherals",
    stock: 10,
    image: "https://example.com/mouse.jpg",
  });

  const cart = await Cart.create({
    owner: "guest-test",
    items: [{ product: product._id, quantity: 2 }],
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  expect(cart.items).toHaveLength(1);
  expect(cart.items[0].quantity).toBe(2);
});

test("rejects duplicate payment intent IDs", async () => {
  await Order.create({
    items: [],
    totalAmount: 0,
    stripePaymentIntentId: "pi_unique_test",
  });

  await expect(
    Order.create({
      items: [],
      totalAmount: 10,
      stripePaymentIntentId: "pi_unique_test",
    }),
  ).rejects.toThrow();
});

test("stores normalized unique user emails", async () => {
  await User.create({
    name: "Test User",
    email: "Test@Example.com",
    passwordHash: "hashed-password",
  });

  await expect(
    User.create({
      name: "Second User",
      email: "test@example.com",
      passwordHash: "another-hash",
    }),
  ).rejects.toThrow();
});
