import { createContext } from "react";
import type { Cart } from "../types/cart";

export interface CartContextValue {
  cart: Cart;
  loading: boolean;
  error: string;
  addItem: (productId: string, quantity?: number) => Promise<void>;
  updateItem: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clear: () => Promise<void>;
  reload: () => Promise<void>;
  dismissError: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
