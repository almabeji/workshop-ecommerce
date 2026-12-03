import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { fetchWishlist, removeWishlistItem } from "../api/wishlist";
import { useAuth } from "../context/useAuth";
import type { Product } from "../types/product";

export function WishlistPage() {
  const { user, loading } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    void fetchWishlist()
      .then((items) => {
        if (active) setProducts(items);
      })
      .catch(() => {
        if (active) setError("Impossible de charger votre liste de favoris.");
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) return <section className="inner-page content-width"><p role="status">Chargement…</p></section>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <section className="inner-page content-width">
      <p className="eyebrow"><span className="eyebrow-dot" />NEXORA / MES FAVORIS</p>
      <h1>Votre sélection.</h1>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {products.length ? (
        <div className="wishlist-panel">
          <div className="wishlist-list">
            {products.map((product) => (
              <article className="wishlist-item" key={product._id}>
                <div>
                  <Link to={`/products/${product._id}`}>{product.name}</Link>
                  <span>{formatPrice(product.price)} · {product.stock > 0 ? "En stock" : "Indisponible"}</span>
                </div>
                <button
                  onClick={() => {
                    void removeWishlistItem(product._id)
                      .then(() => setProducts((current) => current.filter((item) => item._id !== product._id)))
                      .catch(() => setError("Impossible de retirer ce produit des favoris."));
                  }}
                  aria-label={`Retirer ${product.name} des favoris`}
                >
                  Retirer
                </button>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="notice-panel">
          <h2>Votre liste est encore vide.</h2>
          <p>Enregistrez les produits qui vous intéressent pour les retrouver ici.</p>
          <Link className="button button-primary" to="/products">Explorer le catalogue</Link>
        </div>
      )}
    </section>
  );
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
}
