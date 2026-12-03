import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addCartItem as addCartItemRequest,
  clearCart as clearCartRequest,
  fetchCart,
  removeCartItem as removeCartItemRequest,
  updateCartItem as updateCartItemRequest,
} from "../api/cart";
import type { Cart } from "../types/cart";
import { EMPTY_CART } from "../types/cart";
import { CartContext, type CartContextValue } from "./cart-context";

function getRequestError(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "response" in error &&
    typeof error.response === "object" &&
    error.response !== null &&
    "data" in error.response &&
    typeof error.response.data === "object" &&
    error.response.data !== null &&
    "error" in error.response.data &&
    typeof error.response.data.error === "string"
  ) {
    return error.response.data.error;
  }
  return "Le panier est indisponible. Réessayez.";
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const runCartRequest = useCallback(async (request: () => Promise<Cart>) => {
    setError("");
    try {
      const nextCart = await request();
      setCart(nextCart);
    } catch (requestError) {
      const message = getRequestError(requestError);
      setError(message);
      throw new Error(message);
    }
  }, []);

  const reload = useCallback(async () => {
    try {
      await runCartRequest(fetchCart);
    } catch {
      // The visible error state is set by runCartRequest.
    } finally {
      setLoading(false);
    }
  }, [runCartRequest]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  const value = useMemo<CartContextValue>(() => ({
    cart,
    loading,
    error,
    addItem: (productId, quantity = 1) =>
      runCartRequest(() => addCartItemRequest({ productId, quantity })),
    updateItem: (productId, quantity) =>
      runCartRequest(() => updateCartItemRequest(productId, quantity)),
    removeItem: (productId) => runCartRequest(() => removeCartItemRequest(productId)),
    clear: () => runCartRequest(clearCartRequest),
    reload,
    dismissError: () => setError(""),
  }), [cart, loading, error, reload, runCartRequest]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
