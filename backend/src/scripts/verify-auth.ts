import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import request from "supertest";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { app } from "../app.js";
import { User } from "../models/user.model.js";

async function verifyAuthentication(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required. Configure backend/.env.");

  const email = `auth-check-${randomUUID()}@example.invalid`;
  const password = randomBytes(24).toString("base64url");
  let connected = false;
  try {
    await connectDatabase(uri);
    connected = true;

    const registration = await request(app)
      .post("/api/auth/register")
      .send({ name: "Authentication Check", email, password })
      .expect(201);
    if (registration.body.data.user.email !== email) throw new Error("Registration response check failed");
    if (registration.body.data.user.passwordHash !== undefined) {
      throw new Error("Registration response exposed password data");
    }
    console.log("REGISTER: passed");

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email, password })
      .expect(200);
    const token: unknown = login.body.data.token;
    if (typeof token !== "string" || token.length === 0) throw new Error("Login did not return an access token");
    console.log("LOGIN: passed");

    const profile = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    if (profile.body.data.user.email !== email) throw new Error("Authenticated profile check failed");
    console.log("PROTECTED PROFILE: passed");

    await request(app)
      .get("/api/admin/dashboard")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
    console.log("CUSTOMER ADMIN ACCESS: denied");

    const badLogin = await request(app)
      .post("/api/auth/login")
      .send({ email, password: `${password}wrong` })
      .expect(401);
    if (badLogin.body.error !== "Email or password is incorrect") {
      throw new Error("Invalid password did not return the expected safe error");
    }
    console.log("INVALID PASSWORD: rejected");
  } finally {
    try {
      if (connected) await User.deleteOne({ email });
    } finally {
      if (connected) await disconnectDatabase();
    }
  }
}

verifyAuthentication().catch((error: unknown) => {
  const safeError = error instanceof Error ? error.name : "UnknownError";
  console.error(`Authentication verification failed (${safeError}). Check backend configuration.`);
  process.exitCode = 1;
});
