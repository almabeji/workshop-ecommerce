import type { Product } from "./product";

export interface CartItem {
  product: Product;
  quantity: number;
  lineTotal: number;
}

export interface Cart {
  items: CartItem[];
  totalAmount: number;
  itemCount: number;
}

export const EMPTY_CART: Cart = {
  items: [],
  totalAmount: 0,
  itemCount: 0,
};
