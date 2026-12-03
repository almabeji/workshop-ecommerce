import "dotenv/config";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { app } from "../app.js";
import { Cart } from "../models/cart.model.js";
import { Product } from "../models/product.model.js";

async function verifyCart(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required. Configure backend/.env.");

  const owner = randomUUID();
  try {
    await connectDatabase(uri);
    const product = await Product.findOne({ stock: { $gte: 2 } }).sort({ price: 1 });
    if (!product) throw new Error("No product with sufficient stock is available for cart verification");

    const client = request(app);
    const headers = { "X-Cart-Id": owner };
    const empty = await client.get("/api/cart").set(headers).expect(200);
    if (empty.body.data.itemCount !== 0) throw new Error("New cart was not empty");
    console.log("READ EMPTY: passed");

    const added = await client
      .post("/api/cart/items")
      .set(headers)
      .send({ productId: product.id, quantity: 1 })
      .expect(200);
    if (added.body.data.totalAmount !== product.price) throw new Error("Cart amount check failed");
    console.log("ADD: passed");

    const updated = await client
      .patch(`/api/cart/items/${product.id}`)
      .set(headers)
      .send({ quantity: 2 })
      .expect(200);
    if (updated.body.data.itemCount !== 2 || updated.body.data.totalAmount !== product.price * 2) {
      throw new Error("Updated cart amount check failed");
    }
    console.log("UPDATE: passed");

    await client.delete(`/api/cart/items/${product.id}`).set(headers).expect(200);
    const cleared = await client.delete("/api/cart").set(headers).expect(200);
    if (cleared.body.data.itemCount !== 0 || cleared.body.data.totalAmount !== 0) {
      throw new Error("Cart clear check failed");
    }
    console.log("REMOVE AND CLEAR: passed");
    console.log("MongoDB Atlas cart verification passed.");
  } finally {
    await Cart.deleteOne({ owner });
    await disconnectDatabase();
  }
}

verifyCart().catch((error: unknown) => {
  const safeError = error instanceof Error ? error.name : "UnknownError";
  console.error(`Cart verification failed (${safeError}). Check Atlas connectivity and product stock.`);
  process.exitCode = 1;
});
