export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
}

export interface AdminDashboardSummary {
  productCount: number;
  customerCount: number;
  orderCount: number;
  lowStockCount: number;
}
