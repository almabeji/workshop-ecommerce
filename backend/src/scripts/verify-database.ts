import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { Product } from "../models/product.model.js";

async function verifyDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required. Configure backend/.env.");
  }

  let productId: mongoose.Types.ObjectId | undefined;
  try {
    await connectDatabase(uri);
    await mongoose.connection.db?.admin().ping();

    const marker = `CRUD verification ${crypto.randomUUID()}`;
    const created = await Product.create({
      name: marker,
      description: "Temporary database connectivity verification record.",
      price: 1,
      category: "Verification",
      stock: 1,
      image: "https://example.invalid/verification.png",
    });
    productId = created._id;
    console.log("CREATE: passed");

    const found = await Product.findById(productId);
    if (!found || found.name !== marker) throw new Error("Read check failed");
    console.log("READ: passed");

    const updated = await Product.findByIdAndUpdate(
      productId,
      { $set: { stock: 2 } },
      { new: true, runValidators: true },
    );
    if (!updated || updated.stock !== 2) throw new Error("Update check failed");
    console.log("UPDATE: passed");

    await Product.findByIdAndDelete(productId);
    productId = undefined;
    console.log("DELETE: passed");
    console.log("MongoDB Atlas CRUD verification passed.");
  } finally {
    if (productId) await Product.findByIdAndDelete(productId);
    await disconnectDatabase();
  }
}

verifyDatabase().catch((error: unknown) => {
  const safeError = error instanceof Error ? error.name : "UnknownError";
  console.error(`MongoDB verification failed (${safeError}). Check Atlas network access and database user permissions.`);
  process.exitCode = 1;
});
