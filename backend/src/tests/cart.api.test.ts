import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { app } from "../app.js";
import { Cart } from "../models/cart.model.js";
import { Product } from "../models/product.model.js";

let mongo: MongoMemoryServer;
let owner: string;
let laptopId: string;
let mouseId: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  owner = randomUUID();
  await Promise.all([Cart.deleteMany({}), Product.deleteMany({})]);
  const [laptop, mouse] = await Product.create([
    {
      name: "Cart Test Laptop",
      description: "Test laptop",
      price: 999,
      category: "Laptops",
      stock: 3,
      image: "https://example.com/laptop.jpg",
    },
    {
      name: "Cart Test Mouse",
      description: "Test mouse",
      price: 49,
      category: "Peripherals",
      stock: 1,
      image: "https://example.com/mouse.jpg",
    },
  ]);
  laptopId = laptop.id;
  mouseId = mouse.id;
});

const withOwner = (path: string) => request(app).get(path).set("X-Cart-Id", owner);

describe("guest cart API", () => {
  it("requires a valid cart identity and returns an empty cart", async () => {
    await request(app).get("/api/cart").expect(400);
    const response = await withOwner("/api/cart").expect(200);
    expect(response.body.data).toEqual({ items: [], totalAmount: 0, itemCount: 0 });
  });

  it("adds items, aggregates repeated additions and calculates database totals", async () => {
    const first = await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: laptopId, quantity: 2 })
      .expect(200);

    expect(first.body.data.itemCount).toBe(2);
    expect(first.body.data.totalAmount).toBe(1998);

    const second = await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: laptopId, quantity: 1 })
      .expect(200);

    expect(second.body.data.items[0].quantity).toBe(3);
    expect(second.body.data.totalAmount).toBe(2997);
    expect(second.body.data.items[0].product.price).toBe(999);
  });

  it("rejects quantities above available stock and invalid amounts", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: mouseId, quantity: 2 })
      .expect(409);

    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: laptopId, quantity: 0 })
      .expect(400);

    expect(await Cart.countDocuments({ owner })).toBe(0);
  });

  it("updates quantity, removes individual items, and clears the cart", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: laptopId, quantity: 1 })
      .expect(200);

    const updated = await request(app)
      .patch(`/api/cart/items/${laptopId}`)
      .set("X-Cart-Id", owner)
      .send({ quantity: 2 })
      .expect(200);
    expect(updated.body.data.totalAmount).toBe(1998);

    const removed = await request(app)
      .delete(`/api/cart/items/${laptopId}`)
      .set("X-Cart-Id", owner)
      .expect(200);
    expect(removed.body.data.items).toHaveLength(0);

    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: mouseId, quantity: 1 })
      .expect(200);
    const cleared = await request(app)
      .delete("/api/cart")
      .set("X-Cart-Id", owner)
      .expect(200);
    expect(cleared.body.data).toEqual({ items: [], totalAmount: 0, itemCount: 0 });
  });

  it("rejects unknown products, missing cart items and quantities that exceed stock", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: new mongoose.Types.ObjectId().toString(), quantity: 1 })
      .expect(404);

    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: laptopId, quantity: 1 })
      .expect(200);

    await request(app)
      .patch(`/api/cart/items/${laptopId}`)
      .set("X-Cart-Id", owner)
      .send({ quantity: 4 })
      .expect(409);

    await request(app)
      .delete(`/api/cart/items/${mouseId}`)
      .set("X-Cart-Id", owner)
      .expect(404);
  });

  it("keeps carts isolated by owner", async () => {
    await request(app)
      .post("/api/cart/items")
      .set("X-Cart-Id", owner)
      .send({ productId: laptopId, quantity: 1 })
      .expect(200);

    const otherOwnerCart = await request(app)
      .get("/api/cart")
      .set("X-Cart-Id", randomUUID())
      .expect(200);
    expect(otherOwnerCart.body.data.items).toHaveLength(0);
  });
});
