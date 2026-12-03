import "dotenv/config";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { Product } from "../models/product.model.js";
import { PRODUCTS } from "../data/products.js";

async function seed(): Promise<void> {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required. Copy backend/.env.example to backend/.env.");
  }

  await connectDatabase(process.env.MONGODB_URI);
  let inserted = 0;
  for (const product of PRODUCTS) {
    const existing = await Product.exists({ name: product.name });
    if (existing) continue;

    await Product.create({
      ...product,
      specifications: [
        { key: "Brand", value: product.brand },
        { key: "Category", value: product.category },
      ],
    });
    inserted += 1;
  }
  console.log(`Added ${inserted} missing seed products.`);
  await disconnectDatabase();
}

seed().catch(async (error: unknown) => {
  console.error("Seeding failed:", error);
  await disconnectDatabase();
  process.exit(1);
});
