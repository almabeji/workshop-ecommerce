export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface RegistrationDetails extends AuthCredentials {
  name: string;
}

export interface AdminDashboardSummary {
  productCount: number;
  customerCount: number;
  orderCount: number;
  lowStockCount: number;
}

export interface AdminCustomer {
  _id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

export interface AdminOrder {
  _id: string;
  user: { name: string; email: string } | null;
  items: Array<{ name: string; quantity: number }>;
  totalAmount: number;
  status: "pending" | "paid" | "failed" | "cancelled";
  fulfillmentStatus: "unfulfilled" | "processing" | "shipped" | "delivered";
  createdAt: string;
}
