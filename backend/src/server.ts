import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";
import { getJwtSecret } from "./utils/jwt.js";

const port = Number(process.env.PORT || 5000);

async function start(): Promise<void> {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required. Copy backend/.env.example to backend/.env.");
  }
  getJwtSecret();

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
  });
  app.listen(port, () => {
    console.log(`Backend listening on port ${port}`);
  });
}

start().catch((error: unknown) => {
  console.error(`Failed to start backend (${error instanceof Error ? error.name : "UnknownError"}). Check server configuration.`);
  process.exit(1);
});
