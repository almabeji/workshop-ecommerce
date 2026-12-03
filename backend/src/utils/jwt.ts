import jwt from "jsonwebtoken";
import type { AuthenticatedUser } from "../types/auth.js";

const ISSUER = "nexora-api";
const AUDIENCE = "nexora-storefront";

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (
    !secret ||
    Buffer.byteLength(secret, "utf8") < 32 ||
    /replace|change.?me|example/i.test(secret)
  ) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes");
  }
  return secret;
}

export function signAccessToken(user: AuthenticatedUser): string {
  return jwt.sign(
    { role: user.role },
    getJwtSecret(),
    { subject: user.id, expiresIn: "1h", issuer: ISSUER, audience: AUDIENCE },
  );
}

export function verifyAccessToken(token: string): { sub: string } {
  const decoded = jwt.verify(token, getJwtSecret(), {
    algorithms: ["HS256"],
    issuer: ISSUER,
    audience: AUDIENCE,
  });
  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new jwt.JsonWebTokenError("Invalid token subject");
  }
  return { sub: decoded.sub };
}
