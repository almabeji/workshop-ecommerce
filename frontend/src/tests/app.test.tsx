import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "../App";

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

  it("navigates to the catalogue route", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: /^catalogue$/i }));

    expect(screen.getByRole("heading", { name: /^le catalogue$/i })).toBeInTheDocument();
    expect(screen.getByText(/les produits seront affichés ici/i)).toBeInTheDocument();
  });

  it("renders a not-found page for unknown paths", () => {
    render(
      <MemoryRouter initialEntries={["/unknown-route"]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /cette page n’existe pas/i })).toBeInTheDocument();
  });
});
