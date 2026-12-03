import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, vi } from "vitest";
import {
  addCartItem,
  clearCart,
  fetchCart,
  removeCartItem,
  updateCartItem,
} from "../api/cart";
import { fetchProductById, fetchProductCategories, fetchProducts } from "../api/products";
import { AppRoutes } from "../App";
import { CartProvider } from "../context/CartContext";
import { AuthProvider } from "../context/AuthProvider";
import { fetchCurrentUser } from "../api/auth";

vi.mock("../api/auth", () => ({
  fetchCurrentUser: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
}));

vi.mock("../api/cart", () => ({
  addCartItem: vi.fn(),
  clearCart: vi.fn(),
  fetchCart: vi.fn(),
  removeCartItem: vi.fn(),
  updateCartItem: vi.fn(),
}));
vi.mock("../api/products", () => ({
  fetchProductById: vi.fn(),
  fetchProductCategories: vi.fn(),
  fetchProducts: vi.fn(),
}));
vi.mock("../api/wishlist", () => ({
  addWishlistItem: vi.fn(),
  fetchWishlist: vi.fn().mockResolvedValue([]),
  removeWishlistItem: vi.fn(),
}));
vi.mock("../api/reviews", () => ({
  fetchProductReviews: vi.fn().mockResolvedValue({
    reviews: [],
    summary: { average: 0, count: 0 },
  }),
  submitProductReview: vi.fn(),
}));
vi.mock("../api/orders", () => ({
  createOrderPaymentIntent: vi.fn(),
  quoteOrder: vi.fn(),
  fetchMyOrders: vi.fn().mockResolvedValue([]),
}));
vi.mock("../api/notifications", () => ({
  fetchNotifications: vi.fn().mockResolvedValue([]),
  markNotificationRead: vi.fn(),
}));
vi.mock("../lib/stripe", () => ({
  isStripeConfigured: false,
  stripePromise: null,
}));

const productResponse = {
  data: [
    {
      _id: "product-1",
      name: "NovaBook Test",
      description: "A test laptop",
      price: 999,
      category: "Laptops",
      stock: 5,
      image: "https://example.com/laptop.jpg",
      brand: "Nova",
      specifications: [],
      featured: true,
    },
  ],
  pagination: { page: 1, limit: 12, total: 13, totalPages: 2 },
};

const emptyCart = { items: [], totalAmount: 0, itemCount: 0 };
const filledCart = {
  items: [{ product: productResponse.data[0], quantity: 2, lineTotal: 1998 }],
  totalAmount: 1998,
  itemCount: 2,
};

function renderApp(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CartProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </CartProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.mocked(fetchCurrentUser).mockResolvedValue({
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
    role: "customer",
  });
  vi.mocked(fetchCart).mockResolvedValue(emptyCart);
  vi.mocked(addCartItem).mockResolvedValue(filledCart);
  vi.mocked(updateCartItem).mockResolvedValue(filledCart);
  vi.mocked(removeCartItem).mockResolvedValue(emptyCart);
  vi.mocked(clearCart).mockResolvedValue(emptyCart);
  vi.mocked(fetchProductCategories).mockResolvedValue(["Laptops", "Storage"]);
  vi.mocked(fetchProducts).mockResolvedValue(productResponse);
  vi.mocked(fetchProductById).mockResolvedValue(productResponse.data[0]);
});

describe("application routes", () => {
  it("renders the home page and primary navigation", () => {
    renderApp("/");

    expect(
      screen.getByRole("heading", { name: /le bon matériel/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /navigation principale/i })).toBeInTheDocument();
  });

  it("navigates to the cart and offers a way to browse the catalogue", async () => {
    renderApp("/");

    fireEvent.click(screen.getByRole("link", { name: /panier/i }));

    expect(screen.getByRole("heading", { name: /^votre panier$/i })).toBeInTheDocument();
    expect(await screen.findByText(/votre panier est encore vide/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /explorer le catalogue/i }),
    ).toHaveAttribute("href", "/products");
  });

  it("loads real catalog data on the catalogue route", async () => {
    renderApp("/");

    fireEvent.click(screen.getByRole("link", { name: /^catalogue$/i }));

    expect(await screen.findByRole("heading", { name: "NovaBook Test" })).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenCalledWith(
      { search: "", category: "", minPrice: undefined, maxPrice: undefined, sort: "newest", page: 1, limit: 12 },
      expect.any(AbortSignal),
    );
    expect(screen.getByText(/999,00/)).toBeInTheDocument();
  });

  it("requests filtered results when a category is selected", async () => {
    renderApp("/products");

    await screen.findByRole("heading", { name: "NovaBook Test" });
    fireEvent.change(screen.getByRole("combobox", { name: /filtrer par catégorie/i }), {
      target: { value: "Storage" },
    });

    await waitFor(() => {
      expect(fetchProducts).toHaveBeenLastCalledWith(
        {
          search: "",
          category: "Storage",
          minPrice: undefined,
          maxPrice: undefined,
          sort: "newest",
          page: 1,
          limit: 12,
        },
        expect.any(AbortSignal),
      );
    });
  });

  it("debounces catalog search before requesting filtered results", async () => {
    renderApp("/products");

    await screen.findByRole("heading", { name: "NovaBook Test" });
    fireEvent.change(screen.getByRole("searchbox", { name: /rechercher un produit/i }), {
      target: { value: "NovaBook" },
    });

    await waitFor(() => {
      expect(fetchProducts).toHaveBeenLastCalledWith(
        {
          search: "NovaBook",
          category: "",
          minPrice: undefined,
          maxPrice: undefined,
          sort: "newest",
          page: 1,
          limit: 12,
        },
        expect.any(AbortSignal),
      );
    });
  });

  it("requests the selected minimum and maximum prices", async () => {
    renderApp("/products");

    await screen.findByRole("heading", { name: "NovaBook Test" });
    fireEvent.change(screen.getByRole("spinbutton", { name: /prix minimum/i }), {
      target: { value: "500" },
    });
    fireEvent.change(screen.getByRole("spinbutton", { name: /prix maximum/i }), {
      target: { value: "1200" },
    });

    await waitFor(() => {
      expect(fetchProducts).toHaveBeenLastCalledWith(
        {
          search: "",
          category: "",
          minPrice: 500,
          maxPrice: 1200,
          sort: "newest",
          page: 1,
          limit: 12,
        },
        expect.any(AbortSignal),
      );
    });
  });

  it("requests the next page when pagination is used", async () => {
    renderApp("/products");

    await screen.findByRole("heading", { name: "NovaBook Test" });
    fireEvent.click(screen.getByRole("button", { name: /suivant/i }));

    await waitFor(() => {
      expect(fetchProducts).toHaveBeenLastCalledWith(
        {
          search: "",
          category: "",
          minPrice: undefined,
          maxPrice: undefined,
          sort: "newest",
          page: 2,
          limit: 12,
        },
        expect.any(AbortSignal),
      );
    });
  });

  it("renders a not-found page for unknown paths", () => {
    renderApp("/unknown-route");

    expect(screen.getByRole("heading", { name: /cette page n’existe pas/i })).toBeInTheDocument();
  });

  it("loads the selected product detail", async () => {
    renderApp("/products/product-1");

    expect(await screen.findByRole("heading", { name: "NovaBook Test" })).toBeInTheDocument();
    expect(screen.getByText(/999,00/)).toBeInTheDocument();
    expect(fetchProductById).toHaveBeenCalledWith("product-1", expect.any(AbortSignal));
  });

  it("adds a product to the server-backed cart and updates its counter", async () => {
    renderApp("/products/product-1");
    await screen.findByRole("heading", { name: "NovaBook Test" });

    fireEvent.click(screen.getByRole("button", { name: /ajouter au panier/i }));

    expect(await screen.findByRole("link", { name: /2 article/i })).toBeInTheDocument();
    expect(addCartItem).toHaveBeenCalledWith({ productId: "product-1", quantity: 1 });
  });

  it("renders cart quantities, totals and supports quantity changes and removal", async () => {
    vi.mocked(fetchCart).mockResolvedValue(filledCart);
    renderApp("/cart");

    expect(await screen.findByRole("heading", { name: "NovaBook Test" })).toBeInTheDocument();
    expect(screen.getAllByText(/1 998,00/)).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: /augmenter quantité/i }));
    await waitFor(() => {
      expect(updateCartItem).toHaveBeenCalledWith("product-1", 3);
    });

    fireEvent.click(screen.getByRole("button", { name: /retirer/i }));
    await waitFor(() => {
      expect(removeCartItem).toHaveBeenCalledWith("product-1");
    });
  });

  it("navigates from the cart to checkout and explains when Stripe is not configured", async () => {
    vi.mocked(fetchCart).mockResolvedValue(filledCart);
    renderApp("/cart");

    await screen.findByRole("heading", { name: "NovaBook Test" });
    fireEvent.click(screen.getByRole("link", { name: /continuer vers le paiement/i }));

    expect(await screen.findByRole("heading", { name: /finaliser la commande/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /paiement stripe non configuré/i })).toBeInTheDocument();
    expect(screen.getAllByText(/1 998,00/)).toHaveLength(2);
  });

  it("clears the server-backed cart", async () => {
    vi.mocked(fetchCart).mockResolvedValue(filledCart);
    renderApp("/cart");

    await screen.findByRole("heading", { name: "NovaBook Test" });
    fireEvent.click(screen.getByRole("button", { name: /vider le panier/i }));

    await waitFor(() => expect(clearCart).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/votre panier est encore vide/i)).toBeInTheDocument();
  });
});
