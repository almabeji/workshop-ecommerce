import "dotenv/config";
import mongoose from "mongoose";
import {
  AdminBootstrapError,
  createInitialAdmin,
  readAdminBootstrapConfig,
} from "../src/services/admin-bootstrap.js";

async function main(): Promise<void> {
  const config = readAdminBootstrapConfig(process.env);
  if (!process.env.MONGODB_URI) {
    throw new AdminBootstrapError("MONGODB_URI is required; configure the local backend/.env file");
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  try {
    await createInitialAdmin(config);
    console.log("Initial administrator created successfully.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof AdminBootstrapError
    ? error.message
    : `Admin bootstrap failed (${error instanceof Error ? error.name : "UnknownError"})`;
  console.error(message);
  process.exitCode = 1;
});
