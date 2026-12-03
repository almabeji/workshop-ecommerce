import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { User } from "../models/user.model.js";

const adminConfigSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string()
    .min(12, "ADMIN_PASSWORD must contain at least 12 characters")
    .max(72)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

const ADMIN_LOCK_ID = "admin-bootstrap";
const LOCK_TTL_MS = 5 * 60 * 1000;
const PASSWORD_HASH_ROUNDS = 12;

export class AdminBootstrapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminBootstrapError";
  }
}

export interface AdminBootstrapConfig {
  name: string;
  email: string;
  password: string;
}

export function readAdminBootstrapConfig(environment: NodeJS.ProcessEnv): AdminBootstrapConfig {
  const parsed = adminConfigSchema.safeParse({
    name: environment.ADMIN_NAME,
    email: environment.ADMIN_EMAIL,
    password: environment.ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    throw new AdminBootstrapError("ADMIN_NAME, ADMIN_EMAIL and a strong ADMIN_PASSWORD are required");
  }
  return parsed.data;
}

async function acquireBootstrapLock(token: string): Promise<void> {
  const now = new Date();
  try {
    const lockCollection = mongoose.connection.collection<{
      _id: string;
      token: string;
      expiresAt: Date;
    }>("bootstrap_locks");
    const result = await lockCollection.updateOne(
      { _id: ADMIN_LOCK_ID, expiresAt: { $lte: now } },
      { $set: { token, expiresAt: new Date(now.getTime() + LOCK_TTL_MS) } },
      { upsert: true },
    );
    if (result.matchedCount !== 1 && result.upsertedCount !== 1) {
      throw new AdminBootstrapError("Admin bootstrap is already running");
    }
  } catch (error) {
    if (error instanceof AdminBootstrapError) throw error;
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      throw new AdminBootstrapError("Admin bootstrap is already running");
    }
    throw error;
  }
}

export async function createInitialAdmin(config: AdminBootstrapConfig): Promise<void> {
  const validated = adminConfigSchema.safeParse(config);
  if (!validated.success) {
    throw new AdminBootstrapError("Admin bootstrap configuration is invalid");
  }

  const lockToken = new mongoose.Types.ObjectId().toString();
  await acquireBootstrapLock(lockToken);
  try {
    if (await User.exists({ role: "admin" })) {
      throw new AdminBootstrapError("An administrator already exists; no account was created");
    }

    if (await User.exists({ email: validated.data.email })) {
      throw new AdminBootstrapError("This email already belongs to an account; no role was changed");
    }

    const passwordHash = await bcrypt.hash(validated.data.password, PASSWORD_HASH_ROUNDS);
    await User.create({
      name: validated.data.name,
      email: validated.data.email,
      passwordHash,
      role: "admin",
    });
  } finally {
    await mongoose.connection.collection<{
      _id: string;
      token: string;
      expiresAt: Date;
    }>("bootstrap_locks").deleteOne({
      _id: ADMIN_LOCK_ID,
      token: lockToken,
    });
  }
}
