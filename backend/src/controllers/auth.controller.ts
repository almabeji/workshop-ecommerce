import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { loginSchema, registerSchema } from "../validators/auth.js";
import { signAccessToken } from "../utils/jwt.js";
import type { AuthenticatedUser } from "../types/auth.js";

const PASSWORD_HASH_ROUNDS = 12;

function toPublicUser(user: {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: "customer" | "admin";
}): AuthenticatedUser {
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
}

function respondWithSession(user: AuthenticatedUser, response: Response, status = 200): void {
  response.status(status).json({ data: { user, token: signAccessToken(user) } });
}

export async function register(request: Request, response: Response, next: NextFunction) {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid registration details", details: parsed.error.issues });
    return;
  }

  try {
    const existing = await User.findOne({ email: parsed.data.email }).select("_id");
    if (existing) {
      response.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const user = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, PASSWORD_HASH_ROUNDS),
    });
    respondWithSession(toPublicUser(user), response, 201);
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      response.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    next(error);
  }
}

export async function login(request: Request, response: Response, next: NextFunction) {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid login details" });
    return;
  }

  try {
    const user = await User.findOne({ email: parsed.data.email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      response.status(401).json({ error: "Email or password is incorrect" });
      return;
    }
    if (!user.isActive) {
      response.status(403).json({ error: "Account is disabled" });
      return;
    }
    respondWithSession(toPublicUser(user), response);
  } catch (error) {
    next(error);
  }
}

export function getCurrentUser(request: Request, response: Response) {
  if (!request.authUser) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }
  response.json({ data: { user: request.authUser } });
}
