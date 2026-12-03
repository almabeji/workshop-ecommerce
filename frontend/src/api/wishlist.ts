import { apiClient } from "./client";
import type { Product } from "../types/product";

export async function fetchWishlist(): Promise<Product[]> {
  const response = await apiClient.get<{ data: Product[] }>("/wishlist");
  return response.data.data;
}

export async function addWishlistItem(productId: string): Promise<Product> {
  const response = await apiClient.post<{ data: Product }>(`/wishlist/${encodeURIComponent(productId)}`);
  return response.data.data;
}

export async function removeWishlistItem(productId: string): Promise<void> {
  await apiClient.delete(`/wishlist/${encodeURIComponent(productId)}`);
}
