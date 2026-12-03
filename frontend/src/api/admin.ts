import { apiClient } from "./client";
import type { AdminCustomer, AdminDashboardSummary, AdminOrder } from "../types/auth";
import type { Product } from "../types/product";

export interface AdminProductInput {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  image: string;
}

export interface AdminProductUpdate extends AdminProductInput {
  brand?: string;
  featured?: boolean;
  specifications?: Array<{ key: string; value: string }>;
}

export type AdminFulfillmentStatus = "unfulfilled" | "processing" | "shipped" | "delivered";

export interface AdminCoupon {
  _id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minimumOrderAmount: number;
  active: boolean;
}

export interface AdminCouponInput {
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minimumOrderAmount: number;
}

export async function fetchAdminDashboard(): Promise<AdminDashboardSummary> {
  const response = await apiClient.get<{ data: AdminDashboardSummary }>("/admin/dashboard");
  return response.data.data;
}

export async function fetchAdminProducts(): Promise<Product[]> {
  const response = await apiClient.get<{ data: Product[] }>("/admin/products");
  return response.data.data;
}

export async function createAdminProduct(product: AdminProductInput): Promise<Product> {
  const response = await apiClient.post<{ data: Product }>("/admin/products", product);
  return response.data.data;
}

export async function updateAdminProduct(
  productId: string,
  product: AdminProductUpdate,
): Promise<Product> {
  const response = await apiClient.patch<{ data: Product }>(
    `/admin/products/${encodeURIComponent(productId)}`,
    product,
  );
  return response.data.data;
}

export async function deleteAdminProduct(productId: string): Promise<void> {
  await apiClient.delete(`/admin/products/${encodeURIComponent(productId)}`);
}

export async function updateAdminProductStock(productId: string, stock: number): Promise<Product> {
  const response = await apiClient.patch<{ data: Product }>(
    `/admin/products/${encodeURIComponent(productId)}/stock`,
    { stock },
  );
  return response.data.data;
}

export async function fetchAdminOrders(): Promise<AdminOrder[]> {
  const response = await apiClient.get<{ data: AdminOrder[] }>("/admin/orders");
  return response.data.data;
}

export async function updateAdminOrderFulfillment(
  orderId: string,
  fulfillmentStatus: Exclude<AdminFulfillmentStatus, "unfulfilled">,
): Promise<void> {
  await apiClient.patch(
    `/admin/orders/${encodeURIComponent(orderId)}/fulfillment`,
    { fulfillmentStatus },
  );
}

export async function fetchAdminCustomers(): Promise<AdminCustomer[]> {
  const response = await apiClient.get<{ data: AdminCustomer[] }>("/admin/customers");
  return response.data.data;
}

export async function updateAdminCustomerStatus(customerId: string, isActive: boolean): Promise<AdminCustomer> {
  const response = await apiClient.patch<{ data: AdminCustomer }>(
    `/admin/customers/${encodeURIComponent(customerId)}/status`,
    { isActive },
  );
  return response.data.data;
}

export async function fetchAdminCoupons(): Promise<AdminCoupon[]> {
  const response = await apiClient.get<{ data: AdminCoupon[] }>("/admin/coupons");
  return response.data.data;
}

export async function createAdminCoupon(coupon: AdminCouponInput): Promise<AdminCoupon> {
  const response = await apiClient.post<{ data: AdminCoupon }>("/admin/coupons", coupon);
  return response.data.data;
}
