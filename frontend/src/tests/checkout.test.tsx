import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, vi } from "vitest";
import { createOrderPaymentIntent, fetchCheckoutStatus, quoteOrder } from "../api/orders";
import { CheckoutPage } from "../pages/CheckoutPage";

const mocks = vi.hoisted(() => ({
  confirmPayment: vi.fn(),
  useCart: vi.fn(),
  reloadCart: vi.fn(),
}));

vi.mock("../context/useCart", () => ({ useCart: mocks.useCart }));
vi.mock("../api/orders", () => ({
  createOrderPaymentIntent: vi.fn(),
  fetchCheckoutStatus: vi.fn(),
  quoteOrder: vi.fn(),
}));
vi.mock("../api/client", () => ({ getCartId: () => "cart-test-id" }));
vi.mock("../lib/stripe", () => ({
  isStripeConfigured: true,
  stripePromise: Promise.resolve({}),
}));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: ReactNode }) => children,
  PaymentElement: () => <div data-testid="payment-element" />,
  useElements: () => ({}),
  useStripe: () => ({ confirmPayment: mocks.confirmPayment }),
}));

const cart = {
  items: [{
    product: {
      _id: "product-1",
      name: "Test laptop",
      description: "Test",
      price: 100,
      category: "Laptops",
      stock: 5,
      image: "https://example.com/laptop.jpg",
      specifications: [],
      featured: false,
    },
    quantity: 1,
    lineTotal: 100,
  }],
  totalAmount: 100,
  itemCount: 1,
};

function renderCheckout() {
  return render(
    <MemoryRouter>
      <CheckoutPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.stubGlobal("crypto", { randomUUID: () => "stable-test-checkout-key" });
  mocks.useCart.mockReturnValue({
    cart,
    loading: false,
    error: "",
    addItem: vi.fn(),
    updateItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
    reload: mocks.reloadCart,
    dismissError: vi.fn(),
  });
  vi.mocked(quoteOrder).mockResolvedValue({
    subtotal: 100,
    discount: 0,
    total: 100,
  });
  vi.mocked(createOrderPaymentIntent).mockResolvedValue({
    orderId: "order-1",
    clientSecret: "client-secret-test",
    amount: 10_000,
    currency: "eur",
  });
  vi.mocked(fetchCheckoutStatus).mockResolvedValue({
    status: "paid",
    fulfillmentStatus: "unfulfilled",
  });
  mocks.reloadCart.mockResolvedValue(undefined);
  mocks.confirmPayment.mockResolvedValue({
    paymentIntent: { status: "succeeded" },
  });
});

describe("checkout page", () => {
  it("quotes, initializes payment, waits for webhook confirmation and refreshes the cart", async () => {
    renderCheckout();

    expect(await screen.findAllByText(/100,00/)).not.toHaveLength(0);
    expect(quoteOrder).toHaveBeenCalledWith();
    fireEvent.click(screen.getByRole("button", { name: "Continuer vers le paiement" }));

    expect(await screen.findByTestId("payment-element")).toBeInTheDocument();
    expect(createOrderPaymentIntent).toHaveBeenCalledWith("stable-test-checkout-key", undefined);
    fireEvent.click(screen.getByRole("button", { name: "Payer" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Votre panier a été vidé");
    expect(fetchCheckoutStatus).toHaveBeenCalledWith("order-1", "stable-test-checkout-key");
    expect(mocks.reloadCart).toHaveBeenCalledTimes(1);
  });

  it("applies a coupon and uses the server-calculated discounted total", async () => {
    vi.mocked(quoteOrder).mockResolvedValue({
      subtotal: 100,
      discount: 10,
      total: 90,
      couponCode: "SAVE10",
    });
    renderCheckout();

    await screen.findAllByText(/100,00/);
    fireEvent.change(screen.getByLabelText("Code promotionnel"), { target: { value: "save10" } });
    fireEvent.click(screen.getByRole("button", { name: "Appliquer" }));

    expect(await screen.findByText("Code SAVE10 appliqué.")).toBeInTheDocument();
    expect(screen.getByText(/90,00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuer vers le paiement" }));
    await screen.findByTestId("payment-element");
    expect(createOrderPaymentIntent).toHaveBeenCalledWith("stable-test-checkout-key", "SAVE10");
  });

  it("shows coupon validation errors and does not create a payment", async () => {
    const couponError = Object.assign(new Error("Request failed"), {
      isAxiosError: true,
      response: { data: { error: "Coupon invalide" } },
    });
    vi.mocked(quoteOrder)
      .mockResolvedValueOnce({ subtotal: 100, discount: 0, total: 100 })
      .mockRejectedValueOnce(couponError);
    renderCheckout();

    await screen.findAllByText(/100,00/);
    fireEvent.change(screen.getByLabelText("Code promotionnel"), { target: { value: "BADCODE" } });
    fireEvent.click(screen.getByRole("button", { name: "Appliquer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Coupon invalide");
    expect(createOrderPaymentIntent).not.toHaveBeenCalled();
  });

  it("does not initialize payment for an empty cart", async () => {
    mocks.useCart.mockReturnValue({
      cart: { items: [], totalAmount: 0, itemCount: 0 },
      loading: false,
      error: "",
      addItem: vi.fn(),
      updateItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      reload: mocks.reloadCart,
      dismissError: vi.fn(),
    });
    renderCheckout();

    expect(screen.getByRole("heading", { name: "Votre panier est vide." })).toBeInTheDocument();
    await waitFor(() => {
      expect(quoteOrder).not.toHaveBeenCalled();
      expect(createOrderPaymentIntent).not.toHaveBeenCalled();
    });
  });
});
