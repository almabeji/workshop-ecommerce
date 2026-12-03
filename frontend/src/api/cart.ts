import { apiClient } from "./client";
import type { Cart } from "../types/cart";

export interface CartItemInput {
  productId: string;
  quantity: number;
}

async function readCart(response: Promise<{ data: { data: Cart } }>): Promise<Cart> {
  const result = await response;
  return result.data.data;
}

export function fetchCart(): Promise<Cart> {
  return readCart(apiClient.get("/cart"));
}

export function addCartItem(item: CartItemInput): Promise<Cart> {
  return readCart(apiClient.post("/cart/items", item));
}

export function updateCartItem(productId: string, quantity: number): Promise<Cart> {
  return readCart(apiClient.patch(`/cart/items/${encodeURIComponent(productId)}`, { quantity }));
}

export function removeCartItem(productId: string): Promise<Cart> {
  return readCart(apiClient.delete(`/cart/items/${encodeURIComponent(productId)}`));
}

export function clearCart(): Promise<Cart> {
  return readCart(apiClient.delete("/cart"));
}
