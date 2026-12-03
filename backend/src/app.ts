import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { productsRouter } from "./routes/products.routes.js";
import { cartRouter } from "./routes/cart.routes.js";

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  }),
);
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === "production" ? 300 : 1000,
  }),
);
app.use(express.json());

app.get("/api/health", (_request: Request, response: Response) => {
  const ready = mongoose.connection.readyState === 1;
  response.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "unavailable",
    database: ready ? "connected" : "disconnected",
  });
});

app.use("/api/products", productsRouter);
app.use("/api/cart", cartRouter);

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  console.error(`Request failed (${error instanceof Error ? error.name : "UnknownError"})`);
  response.status(500).json({ error: "Internal server error" });
});
