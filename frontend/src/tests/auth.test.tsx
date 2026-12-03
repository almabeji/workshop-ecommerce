import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, vi, expect } from "vitest";
import { fetchCurrentUser, loginUser, registerUser } from "../api/auth";
import { AccountPage, AdminLoginPage, LoginPage, RegisterPage } from "../pages/AuthPages";
import { AdminDashboardPage } from "../pages/AdminDashboardPage";
import {
  createAdminProduct,
  createAdminCoupon,
  deleteAdminProduct,
  fetchAdminCoupons,
  fetchAdminCustomers,
  fetchAdminDashboard,
  fetchAdminOrders,
  fetchAdminProducts,
  updateAdminCustomerStatus,
  updateAdminOrderFulfillment,
  updateAdminProduct,
  updateAdminProductStock,
} from "../api/admin";
import { AuthProvider } from "../context/AuthProvider";

vi.mock("../api/auth", () => ({
  fetchCurrentUser: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
}));
vi.mock("../api/admin", () => ({
  createAdminProduct: vi.fn(),
  createAdminCoupon: vi.fn(),
  deleteAdminProduct: vi.fn(),
  fetchAdminCoupons: vi.fn(),
  fetchAdminCustomers: vi.fn(),
  fetchAdminDashboard: vi.fn(),
  fetchAdminOrders: vi.fn(),
  fetchAdminProducts: vi.fn(),
  updateAdminCustomerStatus: vi.fn(),
  updateAdminOrderFulfillment: vi.fn(),
  updateAdminProduct: vi.fn(),
  updateAdminProductStock: vi.fn(),
}));
vi.mock("../api/orders", () => ({
  fetchMyOrders: vi.fn().mockResolvedValue([]),
}));
vi.mock("../api/notifications", () => ({
  fetchNotifications: vi.fn().mockResolvedValue([]),
  markNotificationRead: vi.fn(),
}));

const session = {
  token: "test-access-token",
  user: { id: "user-1", name: "Ada Lovelace", email: "ada@example.com", role: "customer" as const },
};

function renderAuth(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.mocked(fetchCurrentUser).mockResolvedValue(session.user);
  vi.mocked(loginUser).mockResolvedValue(session);
  vi.mocked(registerUser).mockResolvedValue(session);
  vi.mocked(fetchAdminDashboard).mockResolvedValue({
    productCount: 18,
    customerCount: 4,
    orderCount: 2,
    lowStockCount: 1,
  });
  vi.mocked(fetchAdminProducts).mockResolvedValue([]);
  vi.mocked(fetchAdminOrders).mockResolvedValue([]);
  vi.mocked(fetchAdminCustomers).mockResolvedValue([]);
  vi.mocked(fetchAdminCoupons).mockResolvedValue([]);
  vi.mocked(deleteAdminProduct).mockResolvedValue();
  vi.mocked(createAdminCoupon).mockImplementation(async (coupon) => ({
    _id: "coupon-new",
    ...coupon,
    active: true,
  }));
  vi.mocked(createAdminProduct).mockImplementation(async (product) => ({
    _id: "product-new",
    ...product,
    specifications: [],
    featured: false,
  }));
  vi.mocked(updateAdminProductStock).mockImplementation(async (productId, stock) => ({
    _id: productId,
    name: "Test Product",
    description: "Test description",
    price: 10,
    category: "Test",
    stock,
    image: "https://example.com/image.jpg",
    specifications: [],
    featured: false,
  }));
  vi.mocked(updateAdminProduct).mockImplementation(async (productId, product) => ({
    _id: productId,
    ...product,
    specifications: [],
    featured: false,
  }));
  vi.mocked(updateAdminCustomerStatus).mockImplementation(async (customerId, isActive) => ({
    _id: customerId,
    name: "Managed Customer",
    email: "customer@example.com",
    isActive,
    createdAt: "2026-01-01T00:00:00.000Z",
  }));
  vi.mocked(updateAdminOrderFulfillment).mockResolvedValue();
});

describe("customer authentication pages", () => {
  it("registers a customer and opens their account page", async () => {
    renderAuth("/register");
    const submit = screen.getByRole("button", { name: "Créer mon compte" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Nom complet"), { target: { value: "Ada Lovelace" } });
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText(/Mot de passe/), { target: { value: "correct-horse-42" } });
    fireEvent.click(submit);

    expect(await screen.findByRole("heading", { name: "Bonjour, Ada Lovelace." })).toBeInTheDocument();
    expect(registerUser).toHaveBeenCalledWith({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct-horse-42",
    });
    expect(localStorage.getItem("nexora-access-token")).toBe("test-access-token");

    fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(await screen.findByRole("heading", { name: "Ravi de vous revoir." })).toBeInTheDocument();
    expect(localStorage.getItem("nexora-access-token")).toBeNull();
  });

  it("logs in a customer and surfaces credential errors", async () => {
    vi.mocked(loginUser).mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { error: "Email or password is incorrect" } },
    });
    renderAuth("/login");
    const submit = screen.getByRole("button", { name: "Se connecter" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "incorrect-password" } });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect");

    vi.mocked(loginUser).mockResolvedValueOnce(session);
    fireEvent.click(submit);
    expect(await screen.findByRole("heading", { name: "Bonjour, Ada Lovelace." })).toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "incorrect-password",
    });
    await waitFor(() => expect(localStorage.getItem("nexora-access-token")).toBe("test-access-token"));
  });

  it("redirects unauthenticated visitors away from the account page", async () => {
    renderAuth("/account");
    expect(await screen.findByRole("heading", { name: "Ravi de vous revoir." })).toBeInTheDocument();
  });

  it("allows an administrator to log in and load the protected dashboard", async () => {
    vi.mocked(loginUser).mockResolvedValue({
      token: "admin-access-token",
      user: { ...session.user, role: "admin" },
    });
    renderAuth("/admin/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "admin@example.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "admin-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(await screen.findByRole("heading", { name: "Tableau de bord." })).toBeInTheDocument();
    expect(await screen.findByText("18")).toBeInTheDocument();
    expect(fetchAdminDashboard).toHaveBeenCalledTimes(1);
  });

  it("allows an administrator to create products and update stock", async () => {
    vi.mocked(loginUser).mockResolvedValue({
      token: "admin-access-token",
      user: { ...session.user, role: "admin" },
    });
    vi.mocked(fetchAdminProducts).mockResolvedValue([{
      _id: "product-1",
      name: "Managed Laptop",
      description: "Test inventory product",
      price: 999,
      category: "Laptops",
      stock: 5,
      image: "https://example.com/laptop.jpg",
      specifications: [],
      featured: false,
    }]);
    renderAuth("/admin/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "admin@example.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "admin-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));

    const stock = await screen.findByLabelText("Stock Managed Laptop");
    fireEvent.change(stock, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(updateAdminProductStock).toHaveBeenCalledWith("product-1", 12);
    });

    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "New Accessory" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "New catalog item" } });
    fireEvent.change(screen.getByLabelText("Prix (€)"), { target: { value: "24.99" } });
    fireEvent.change(screen.getByLabelText("Catégorie"), { target: { value: "Accessories" } });
    fireEvent.change(screen.getByLabelText("Stock initial"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("URL de l’image"), {
      target: { value: "https://example.com/accessory.jpg" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Créer le produit" }));
    await waitFor(() => {
      expect(createAdminProduct).toHaveBeenCalledWith({
        name: "New Accessory",
        description: "New catalog item",
        price: 24.99,
        category: "Accessories",
        stock: 8,
        image: "https://example.com/accessory.jpg",
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "Commandes" }));
    expect(await screen.findByText("Aucune commande.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clients" }));
    expect(await screen.findByText("Aucun client.")).toBeInTheDocument();
  });

  it("allows administrators to create coupon codes", async () => {
    vi.mocked(loginUser).mockResolvedValue({
      token: "admin-token",
      user: { id: "admin-1", name: "Admin", email: "admin@example.com", role: "admin" },
    });
    renderAuth("/admin/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "admin@example.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "a-secure-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));

    await screen.findByRole("heading", { name: "Tableau de bord." });
    fireEvent.click(await screen.findByRole("button", { name: "Promotions" }));
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "SAVE10" } });
    fireEvent.change(screen.getByLabelText("Valeur"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer le code" }));

    await waitFor(() => {
      expect(createAdminCoupon).toHaveBeenCalledWith({
        code: "SAVE10",
        discountType: "percentage",
        discountValue: 10,
        minimumOrderAmount: 0,
      });
    });
    expect(await screen.findByText("Code promotionnel SAVE10 créé.")).toBeInTheDocument();
  });

  it("allows administrators to edit products, advance fulfillment and disable customer access", async () => {
    vi.mocked(loginUser).mockResolvedValue({
      token: "admin-access-token",
      user: { ...session.user, role: "admin" },
    });
    vi.mocked(fetchAdminProducts).mockResolvedValue([{
      _id: "product-1",
      name: "Managed Laptop",
      description: "Test inventory product",
      price: 999,
      category: "Laptops",
      stock: 5,
      image: "https://example.com/laptop.jpg",
      specifications: [],
      featured: false,
    }]);
    vi.mocked(fetchAdminOrders).mockResolvedValue([{
      _id: "order-1",
      user: { name: "Customer", email: "customer@example.com" },
      items: [{ name: "Managed Laptop", quantity: 1 }],
      totalAmount: 999,
      status: "paid",
      fulfillmentStatus: "unfulfilled",
      createdAt: "2026-01-01T00:00:00.000Z",
    }]);
    vi.mocked(fetchAdminCustomers).mockResolvedValue([{
      _id: "customer-1",
      name: "Managed Customer",
      email: "customer@example.com",
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
    }]);
    renderAuth("/admin/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "admin@example.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "admin-password-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));

    fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
    await screen.findByRole("heading", { name: "Modifier Managed Laptop" });
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Updated Laptop" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));
    await waitFor(() => expect(updateAdminProduct).toHaveBeenCalledWith(
      "product-1",
      expect.objectContaining({ name: "Updated Laptop", price: 999 }),
    ));

    fireEvent.click(screen.getByRole("button", { name: "Commandes" }));
    fireEvent.click(await screen.findByRole("button", { name: "Préparer" }));
    await waitFor(() => expect(updateAdminOrderFulfillment).toHaveBeenCalledWith("order-1", "processing"));

    fireEvent.click(screen.getByRole("button", { name: "Clients" }));
    fireEvent.click(await screen.findByRole("button", { name: "Désactiver" }));
    await waitFor(() => expect(updateAdminCustomerStatus).toHaveBeenCalledWith("customer-1", false));
  });

  it("rejects a customer attempting administrator login and blocks the admin page", async () => {
    renderAuth("/admin/login");
    await waitFor(() => expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "customer-password-12" } });
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ne possède pas les droits administrateur");
    expect(fetchAdminDashboard).not.toHaveBeenCalled();

    localStorage.setItem("nexora-access-token", "customer-token");
    renderAuth("/admin");
    expect(await screen.findByRole("heading", { name: "Bonjour, Ada Lovelace." })).toBeInTheDocument();
    expect(fetchAdminDashboard).not.toHaveBeenCalled();
  });
});
