import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { Cart } from "../models/cart.model.js";
import { Product } from "../models/product.model.js";
import {
  addCartItemSchema,
  cartItemParamsSchema,
  cartOwnerSchema,
  updateCartItemSchema,
} from "../validators/cart.js";

const CART_TTL_DAYS = 30;

function getOwner(request: Request, response: Response): string | undefined {
  const parsed = cartOwnerSchema.safeParse(request.header("x-cart-id"));
  if (!parsed.success) {
    response.status(400).json({ error: "A valid X-Cart-Id UUID header is required" });
    return undefined;
  }
  return parsed.data;
}

async function findOrCreateCart(owner: string) {
  const existing = await Cart.findOne({ owner });
  if (existing) return existing;

  try {
    return await Cart.create({
      owner,
      items: [],
      expiresAt: new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000),
    });
  } catch (error) {
    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000
    ) {
      const concurrentCart = await Cart.findOne({ owner });
      if (concurrentCart) return concurrentCart;
    }
    throw error;
  }
}

function refreshExpiration(cart: { expiresAt: Date }): void {
  cart.expiresAt = new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000);
}

async function toCartResponse(cartId: string) {
  const cart = await Cart.findOne({ owner: cartId })
    .populate("items.product", "name description price category stock image brand")
    .lean();

  const items = (cart?.items ?? [])
    .filter((item) => item.product && typeof item.product === "object")
    .map((item) => {
      const product = item.product as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        price: number;
        category: string;
        stock: number;
        image: string;
        brand?: string;
      };
      return {
        product,
        quantity: item.quantity,
        lineTotal: product.price * item.quantity,
      };
    });

  return {
    data: {
      items,
      totalAmount: items.reduce((total, item) => total + item.lineTotal, 0),
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
    },
  };
}

export async function getCart(request: Request, response: Response, next: NextFunction) {
  const owner = getOwner(request, response);
  if (!owner) return;

  try {
    response.json(await toCartResponse(owner));
  } catch (error) {
    next(error);
  }
}

export async function addCartItem(request: Request, response: Response, next: NextFunction) {
  const owner = getOwner(request, response);
  if (!owner) return;
  const parsed = addCartItemSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid cart item", details: parsed.error.issues });
    return;
  }

  try {
    const product = await Product.findById(parsed.data.productId);
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }

    const currentCart = await Cart.findOne({ owner });
    const existingItem = currentCart?.items.find((item) => item.product.toString() === product.id);
    const nextQuantity = (existingItem?.quantity ?? 0) + parsed.data.quantity;
    if (product.stock < nextQuantity) {
      response.status(409).json({
        error: "Insufficient stock",
        available: product.stock,
        requested: nextQuantity,
      });
      return;
    }

    const cart = currentCart ?? await findOrCreateCart(owner);
    const cartItem = cart.items.find((item) => item.product.toString() === product.id);
    if (cartItem) cartItem.quantity = nextQuantity;
    else cart.items.push({ product: product._id, quantity: parsed.data.quantity });
    refreshExpiration(cart);
    await cart.save();
    response.status(200).json(await toCartResponse(owner));
  } catch (error) {
    next(error);
  }
}

export async function updateCartItem(request: Request, response: Response, next: NextFunction) {
  const owner = getOwner(request, response);
  if (!owner) return;
  const params = cartItemParamsSchema.safeParse(request.params);
  const body = updateCartItemSchema.safeParse(request.body);
  if (!params.success || !body.success) {
    response.status(400).json({ error: "Invalid cart item update" });
    return;
  }

  try {
    const product = await Product.findById(params.data.productId);
    if (!product) {
      response.status(404).json({ error: "Product not found" });
      return;
    }
    if (product.stock < body.data.quantity) {
      response.status(409).json({
        error: "Insufficient stock",
        available: product.stock,
        requested: body.data.quantity,
      });
      return;
    }

    const cart = await Cart.findOne({ owner });
    const item = cart?.items.find((entry) => entry.product.toString() === product.id);
    if (!cart || !item) {
      response.status(404).json({ error: "Cart item not found" });
      return;
    }

    item.quantity = body.data.quantity;
    refreshExpiration(cart);
    await cart.save();
    response.json(await toCartResponse(owner));
  } catch (error) {
    next(error);
  }
}

export async function removeCartItem(request: Request, response: Response, next: NextFunction) {
  const owner = getOwner(request, response);
  if (!owner) return;
  const params = cartItemParamsSchema.safeParse(request.params);
  if (!params.success) {
    response.status(400).json({ error: "Invalid product ID" });
    return;
  }

  try {
    const cart = await Cart.findOne({ owner });
    if (!cart) {
      response.status(404).json({ error: "Cart not found" });
      return;
    }
    const itemIndex = cart.items.findIndex((item) => item.product.toString() === params.data.productId);
    if (itemIndex < 0) {
      response.status(404).json({ error: "Cart item not found" });
      return;
    }
    cart.items.splice(itemIndex, 1);
    refreshExpiration(cart);
    await cart.save();
    response.json(await toCartResponse(owner));
  } catch (error) {
    next(error);
  }
}

export async function clearCart(request: Request, response: Response, next: NextFunction) {
  const owner = getOwner(request, response);
  if (!owner) return;

  try {
    const cart = await Cart.findOne({ owner });
    if (cart) {
      cart.set("items", []);
      refreshExpiration(cart);
      await cart.save();
    }
    response.json(await toCartResponse(owner));
  } catch (error) {
    next(error);
  }
}
