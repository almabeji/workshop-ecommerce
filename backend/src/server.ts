import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";

const port = Number(process.env.PORT || 5000);

async function start(): Promise<void> {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, () => {
    console.log(`Backend listening on port ${port}`);
  });
}

start().catch((error: unknown) => {
  console.error("Failed to start backend:", error);
  process.exit(1);
});
