import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, vi } from "vitest";
import { fetchWishlist, removeWishlistItem } from "../api/wishlist";
import { WishlistPage } from "../pages/WishlistPage";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
}));

vi.mock("../context/useAuth", () => ({ useAuth: mocks.useAuth }));
vi.mock("../api/wishlist", () => ({
  fetchWishlist: vi.fn(),
  removeWishlistItem: vi.fn(),
}));

const product = {
  _id: "product-1",
  name: "Saved laptop",
  description: "Test laptop",
  price: 250,
  category: "Laptops",
  stock: 3,
  image: "https://example.com/laptop.jpg",
  specifications: [],
  featured: false,
};

function renderWishlist() {
  return render(
    <MemoryRouter>
      <WishlistPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useAuth.mockReturnValue({
    user: { id: "customer-1", name: "Customer", email: "customer@example.com", role: "customer" },
    loading: false,
  });
  vi.mocked(fetchWishlist).mockResolvedValue([product]);
  vi.mocked(removeWishlistItem).mockResolvedValue();
});

describe("wishlist page", () => {
  it("loads saved products and removes an item after API success", async () => {
    renderWishlist();

    expect(await screen.findByRole("link", { name: "Saved laptop" })).toHaveAttribute(
      "href",
      "/products/product-1",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retirer Saved laptop des favoris" }));

    await waitFor(() => expect(removeWishlistItem).toHaveBeenCalledWith("product-1"));
    expect(await screen.findByRole("heading", { name: "Votre liste est encore vide." })).toBeInTheDocument();
  });

  it("shows a clear error if favorites cannot be loaded", async () => {
    vi.mocked(fetchWishlist).mockRejectedValue(new Error("network unavailable"));
    renderWishlist();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de charger votre liste de favoris.",
    );
  });

  it("keeps the product visible when removal fails", async () => {
    vi.mocked(removeWishlistItem).mockRejectedValue(new Error("network unavailable"));
    renderWishlist();

    fireEvent.click(await screen.findByRole("button", { name: "Retirer Saved laptop des favoris" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de retirer ce produit des favoris.",
    );
    expect(screen.getByRole("link", { name: "Saved laptop" })).toBeInTheDocument();
  });
});
