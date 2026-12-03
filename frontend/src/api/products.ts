import { apiClient } from "./client";
import type { Product, ProductListResponse } from "../types/product";

export interface ProductFilters {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: "newest" | "price-asc" | "price-desc" | "name-asc";
  page?: number;
  limit?: number;
}

export async function fetchProducts(
  filters: ProductFilters = {},
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const response = await apiClient.get<ProductListResponse>("/products", {
    params: filters,
    signal,
  });
  return response.data;
}

export async function fetchProductCategories(signal?: AbortSignal): Promise<string[]> {
  const response = await apiClient.get<{ data: string[] }>("/products/categories", { signal });
  return response.data.data;
}

export async function fetchProductById(id: string, signal?: AbortSignal): Promise<Product> {
  const response = await apiClient.get<{ data: Product }>(`/products/${encodeURIComponent(id)}`, {
    signal,
  });
  return response.data.data;
}
