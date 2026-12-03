import { apiClient } from "./client";

export interface CustomerNotification {
  _id: string;
  order: string;
  type: "order_paid" | "order_failed" | "order_cancelled";
  message: string;
  readAt: string | null;
  createdAt: string;
}

export async function fetchNotifications(): Promise<CustomerNotification[]> {
  const response = await apiClient.get<{ data: CustomerNotification[] }>("/notifications");
  return response.data.data;
}

export async function markNotificationRead(notificationId: string): Promise<CustomerNotification> {
  const response = await apiClient.patch<{ data: CustomerNotification }>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
  );
  return response.data.data;
}
