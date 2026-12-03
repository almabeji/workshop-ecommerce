import "dotenv/config";
import mongoose from "mongoose";
import request from "supertest";
import { app } from "../app.js";
import { readAdminBootstrapConfig } from "../services/admin-bootstrap.js";

async function verifyAdmin(): Promise<void> {
  const config = readAdminBootstrapConfig(process.env);
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required. Configure backend/.env.");
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  try {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: config.email, password: config.password })
      .expect(200);
    if (login.body.data.user.role !== "admin") {
      throw new Error("Configured account does not have the administrator role");
    }

    const dashboard = await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${login.body.data.token}`)
      .expect(200);
    if (
      typeof dashboard.body.data.productCount !== "number" ||
      typeof dashboard.body.data.orderCount !== "number"
    ) {
      throw new Error("Admin dashboard response is invalid");
    }
    console.log("ADMIN LOGIN: passed");
    console.log("ADMIN DASHBOARD: passed");
  } finally {
    await mongoose.disconnect();
  }
}

verifyAdmin().catch((error: unknown) => {
  const safeError = error instanceof Error ? error.name : "UnknownError";
  console.error(`Admin verification failed (${safeError}). Check local configuration and account status.`);
  process.exitCode = 1;
});
