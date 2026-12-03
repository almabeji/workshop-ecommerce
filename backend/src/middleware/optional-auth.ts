import type { NextFunction, Request, Response } from "express";
import { User } from "../models/user.model.js";
import { verifyAccessToken } from "../utils/jwt.js";

export async function optionalAuth(request: Request, response: Response, next: NextFunction) {
  const authorization = request.header("authorization");
  if (!authorization) {
    next();
    return;
  }

  const match = authorization.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    response.status(401).json({ error: "Invalid authorization header" });
    return;
  }

  try {
    const { sub } = verifyAccessToken(match[1]);
    const user = await User.findById(sub).select("_id name email role isActive");
    if (!user) {
      response.status(401).json({ error: "Invalid or expired access token" });
      return;
    }
    if (!user.isActive) {
      response.status(403).json({ error: "Account is disabled" });
      return;
    }
    request.authUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch (error) {
    if (
      error instanceof Error &&
      ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)
    ) {
      response.status(401).json({ error: "Invalid or expired access token" });
      return;
    }
    next(error);
  }
}
