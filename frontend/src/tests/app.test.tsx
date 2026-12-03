import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, vi } from "vitest";
import { fetchProductById, fetchProductCategories, fetchProducts } from "../api/products";
import { AppRoutes } from "../App";

vi.mock("../api/products", () => ({
  fetchProductById: vi.fn(),
  fetchProductCategories: vi.fn(),
  fetchProducts: vi.fn(),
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

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchProductCategories).mockResolvedValue(["Laptops", "Storage"]);
  vi.mocked(fetchProducts).mockResolvedValue(productResponse);
  vi.mocked(fetchProductById).mockResolvedValue(productResponse.data[0]);
});

describe("application routes", () => {
  it("renders the home page and primary navigation", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: /le bon matériel/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /navigation principale/i })).toBeInTheDocument();
  });

  it("navigates to the cart and offers a way to browse the catalogue", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: /panier/i }));

    expect(screen.getByRole("heading", { name: /^votre panier$/i })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /explorer le catalogue/i }),
    ).toHaveAttribute("href", "/products");
  });

  it("loads real catalog data on the catalogue route", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: /^catalogue$/i }));

    expect(await screen.findByRole("heading", { name: "NovaBook Test" })).toBeInTheDocument();
    expect(fetchProducts).toHaveBeenCalledWith(
      { search: "", category: "", minPrice: undefined, maxPrice: undefined, sort: "newest", page: 1, limit: 12 },
      expect.any(AbortSignal),
    );
    expect(screen.getByText(/999,00/)).toBeInTheDocument();
  });

  it("requests filtered results when a category is selected", async () => {
    render(
      <MemoryRouter initialEntries={["/products"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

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
    render(
      <MemoryRouter initialEntries={["/products"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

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
    render(
      <MemoryRouter initialEntries={["/products"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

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
    render(
      <MemoryRouter initialEntries={["/products"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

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
    render(
      <MemoryRouter initialEntries={["/unknown-route"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /cette page n’existe pas/i })).toBeInTheDocument();
  });

  it("loads the selected product detail", async () => {
    render(
      <MemoryRouter initialEntries={["/products/product-1"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "NovaBook Test" })).toBeInTheDocument();
    expect(screen.getByText(/999,00/)).toBeInTheDocument();
    expect(fetchProductById).toHaveBeenCalledWith("product-1", expect.any(AbortSignal));
  });
});
