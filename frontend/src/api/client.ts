import axios from "axios";

const configuredUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
const normalizedUrl = configuredUrl.replace(/\/+$/, "");
const apiBaseUrl = normalizedUrl.endsWith("/api") ? normalizedUrl : `${normalizedUrl}/api`;
const CART_ID_STORAGE_KEY = "nexora-cart-id";
const TOKEN_STORAGE_KEY = "nexora-access-token";

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10_000,
  headers: { Accept: "application/json" },
});

export function getCartId(): string {
  let cartId = localStorage.getItem(CART_ID_STORAGE_KEY);
  if (!cartId) {
    cartId = crypto.randomUUID();
    localStorage.setItem(CART_ID_STORAGE_KEY, cartId);
  }
  return cartId;
}

apiClient.interceptors.request.use((config) => {
  config.headers.set("X-Cart-Id", getCartId());
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});
