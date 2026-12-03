import { apiClient } from "./client";

export interface PaymentIntentDetails {
  orderId: string;
  clientSecret: string;
  amount: number;
  currency: string;
}

export interface OrderQuote {
  subtotal: number;
  discount: number;
  total: number;
  couponCode?: string;
}

export interface CustomerOrder {
  _id: string;
  items: Array<{ name: string; unitPrice: number; quantity: number }>;
  subtotalAmount: number;
  discountAmount: number;
  couponCode?: string;
  totalAmount: number;
  status: "pending" | "paid" | "failed" | "cancelled";
  fulfillmentStatus: "unfulfilled" | "processing" | "shipped" | "delivered";
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutStatus {
  status: "pending" | "paid" | "failed" | "cancelled";
  fulfillmentStatus: "unfulfilled" | "processing" | "shipped" | "delivered";
}

export async function createOrderPaymentIntent(
  idempotencyKey: string,
  couponCode?: string,
): Promise<PaymentIntentDetails> {
  const response = await apiClient.post<{ data: PaymentIntentDetails }>(
    "/orders/payment-intent",
    couponCode ? { couponCode } : {},
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return response.data.data;
}

export async function quoteOrder(couponCode?: string): Promise<OrderQuote> {
  const response = await apiClient.post<{ data: OrderQuote }>("/orders/quote", couponCode ? { couponCode } : {});
  return response.data.data;
}

export async function fetchMyOrders(): Promise<CustomerOrder[]> {
  const response = await apiClient.get<{ data: CustomerOrder[] }>("/orders/mine");
  return response.data.data;
}

export async function fetchCheckoutStatus(
  orderId: string,
  checkoutKey: string,
): Promise<CheckoutStatus> {
  const response = await apiClient.get<{ data: CheckoutStatus }>(
    `/orders/${encodeURIComponent(orderId)}/checkout-status`,
    { headers: { "Idempotency-Key": checkoutKey } },
  );
  return response.data.data;
}
