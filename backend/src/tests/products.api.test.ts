import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { app } from "../app.js";
import { Product } from "../models/product.model.js";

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
  await Product.deleteMany({});
  await Product.insertMany([
    {
      name: "Atlas Test Laptop",
      description: "Portable computer for creative work",
      price: 999,
      category: "Laptops",
      stock: 5,
      image: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853",
      brand: "Nova",
    },
    {
      name: "Atlas Test Mouse",
      description: "Wireless pointer",
      price: 49,
      category: "Peripherals",
      stock: 0,
      image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46",
      brand: "KeysPro",
    },
    {
      name: "Atlas Test SSD",
      description: "Fast solid state storage",
      price: 129,
      category: "Storage",
      stock: 12,
      image: "https://images.unsplash.com/photo-1597872200888-9ba3fd8e5a8a",
      brand: "FlashCore",
    },
  ]);
});

describe("product catalog API", () => {
  it("returns products with pagination metadata", async () => {
    const response = await request(app).get("/api/products?limit=2&page=1").expect(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
  });

  it("filters products by case-insensitive category and price", async () => {
    const response = await request(app)
      .get("/api/products?category=laptops&minPrice=500&maxPrice=1200")
      .expect(200);

    expect(response.body.data.map((product: { name: string }) => product.name)).toEqual([
      "Atlas Test Laptop",
    ]);
  });

  it("searches product name, description and brand", async () => {
    const response = await request(app).get("/api/products?search=flashcore").expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].name).toBe("Atlas Test SSD");
  });

  it("sorts products by price in the requested direction", async () => {
    const ascending = await request(app).get("/api/products?sort=price-asc").expect(200);
    const descending = await request(app).get("/api/products?sort=price-desc").expect(200);

    expect(ascending.body.data.map((product: { price: number }) => product.price)).toEqual([
      49, 129, 999,
    ]);
    expect(descending.body.data.map((product: { price: number }) => product.price)).toEqual([
      999, 129, 49,
    ]);
  });

  it("returns sorted categories from the stored products", async () => {
    const response = await request(app).get("/api/products/categories").expect(200);

    expect(response.body.data).toEqual(["Laptops", "Peripherals", "Storage"]);
  });

  it("returns product details and handles malformed or missing IDs", async () => {
    const product = await Product.findOne({ name: "Atlas Test Laptop" }).orFail();

    await request(app).get(`/api/products/${product.id}`).expect(200).expect(({ body }) => {
      expect(body.data.name).toBe("Atlas Test Laptop");
    });
    await request(app).get("/api/products/not-an-object-id").expect(400);
    await request(app).get(`/api/products/${new mongoose.Types.ObjectId()}`).expect(404);
  });

  it("rejects invalid pagination and contradictory price ranges", async () => {
    await request(app).get("/api/products?page=0").expect(400);
    await request(app).get("/api/products?minPrice=200&maxPrice=100").expect(400);
  });
});
