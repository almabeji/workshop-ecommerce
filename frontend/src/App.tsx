import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Link, NavLink, Route, Routes, useParams, useSearchParams } from "react-router-dom";
import { fetchProductById, fetchProductCategories, fetchProducts } from "./api/products";
import { ProductImage } from "./components/ProductImage";
import { CartProvider } from "./context/CartContext";
import { useCart } from "./context/useCart";
import { AuthProvider } from "./context/AuthProvider";
import { useAuth } from "./context/useAuth";
import { AccountPage, AdminLoginPage, LoginPage, RegisterPage } from "./pages/AuthPages";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { ProductReviews } from "./pages/ProductReviews";
import { WishlistPage } from "./pages/WishlistPage";
import { addWishlistItem, fetchWishlist, removeWishlistItem } from "./api/wishlist";
import "./styles/global.css";
import type { Product, ProductListResponse } from "./types/product";

function Layout() {
  const { cart } = useCart();
  const { user, logout } = useAuth();
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Nexora, accueil">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>NEXORA</span>
        </Link>
        <nav className="main-nav" aria-label="Navigation principale">
          <NavLink to="/" end>
            Accueil
          </NavLink>
          <NavLink to="/products">Catalogue</NavLink>
        </nav>
        <div className="account-actions">
          <Link className="account-link" to={user ? "/account" : "/login"}>
            {user ? "Mon compte" : "Connexion"}
          </Link>
          {user && <button className="logout-link" onClick={logout}>Déconnexion</button>}
        </div>
        <Link className="cart-link" to="/cart">
          <span className="cart-icon" aria-hidden="true">
            ◇
          </span>
          <span>Panier</span>
          <span className="cart-count" aria-label={`${cart.itemCount} article(s)`}>{cart.itemCount}</span>
        </Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <Link className="brand footer-brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>NEXORA</span>
        </Link>
        <p>La technologie, choisie avec intention.</p>
        <span className="footer-note">© {new Date().getFullYear()} Nexora</span>
      </footer>
    </div>
  );
}

function HomePage() {
  return (
    <div className="home-page">
      <section className="hero content-width">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            VOTRE ESPACE HIGH-TECH
          </p>
          <h1>
            Le bon matériel.
            <br />
            <span>Vos meilleures idées.</span>
          </h1>
          <p className="hero-description">
            Explorez un univers de composants et d’équipements informatiques
            pensés pour accompagner vos projets, du setup quotidien aux grandes
            performances.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/products">
              Explorer le catalogue <span aria-hidden="true">↗</span>
            </Link>
            <a className="text-link" href="#approche">
              Découvrir Nexora <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-caption">
            <span className="caption-line" />
            <span>TECHNOLOGIE, SANS COMPROMIS</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration abstraite d’un ordinateur">
          <div className="art-glow" />
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-chip">
            <div className="chip-topline">
              <span>NXR / CORE</span>
              <span>01—24</span>
            </div>
            <div className="chip-symbol" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="chip-bottomline">
              <span>ENGINEERED FOR WHAT’S NEXT</span>
              <span className="chip-status">● ONLINE</span>
            </div>
          </div>
          <span className="art-index">FIG. 01 / PERFORMANCE</span>
          <span className="art-coordinate">48°51′24″N&nbsp; 2°21′08″E</span>
        </div>
      </section>
      <section className="approach content-width" id="approche">
        <div className="section-label">
          <span>01</span>
          <span>NOTRE APPROCHE</span>
        </div>
        <div className="approach-content">
          <h2>
            Chaque détail compte.
            <br />
            <span>À commencer par le choix.</span>
          </h2>
          <p>
            Construire, créer, jouer ou travailler : trouvez les équipements
            qui correspondent à votre façon d’avancer. Notre catalogue se
            concentre sur l’essentiel, avec une expérience simple et claire.
          </p>
        </div>
      </section>
      <section className="home-cta content-width">
        <div>
          <p className="eyebrow">PRÊT À TROUVER VOTRE SETUP ?</p>
          <h2>La suite commence ici.</h2>
        </div>
        <Link className="button button-dark" to="/products">
          Voir le catalogue <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </div>
  );
}

function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sort = (searchParams.get("sort") || "newest") as
    | "newest"
    | "price-asc"
    | "price-desc"
    | "name-asc";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const [products, setProducts] = useState<ProductListResponse | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryToken, setRetryToken] = useState(0);

  const updateFilter = useCallback((key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const controller = new AbortController();
    fetchProductCategories(controller.signal)
      .then(setCategories)
      .catch(() => {
        if (!controller.signal.aborted) setError("Impossible de charger les catégories.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchProducts({
      search,
      category,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      sort,
      page,
      limit: 12,
    }, controller.signal)
      .then((result) => {
        setProducts(result);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Le catalogue est momentanément indisponible. Réessayez.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [search, category, minPrice, maxPrice, sort, page, retryToken]);

  return (
    <section className="inner-page content-width">
      <p className="eyebrow">
        <span className="eyebrow-dot" />
        NEXORA / CATALOGUE
      </p>
      <h1>Le catalogue</h1>
      <p className="inner-description">
        Trouvez les composants et équipements qui correspondent à votre setup.
      </p>
      <div className="catalog-toolbar">
        <CatalogSearch key={search} search={search} onSearch={(value) => updateFilter("search", value)} />
        <label className="filter-field">
          <span className="sr-only">Filtrer par catégorie</span>
          <select value={category} onChange={(event) => updateFilter("category", event.target.value)}>
            <option value="">Toutes les catégories</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="filter-field price-filter">
          <span className="sr-only">Prix minimum en euros</span>
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(event) => updateFilter("minPrice", event.target.value)}
            placeholder="Min. €"
          />
        </label>
        <label className="filter-field price-filter">
          <span className="sr-only">Prix maximum en euros</span>
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(event) => updateFilter("maxPrice", event.target.value)}
            placeholder="Max. €"
          />
        </label>
        <label className="filter-field sort-field">
          <span className="sr-only">Trier les produits</span>
          <select value={sort} onChange={(event) => updateFilter("sort", event.target.value)}>
            <option value="newest">Nouveautés</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
            <option value="name-asc">Nom A–Z</option>
          </select>
        </label>
      </div>
      {error ? (
        <div className="catalog-state catalog-error" role="alert">
          <h2>Une erreur est survenue.</h2>
          <p>{error}</p>
          <button className="button button-dark" onClick={() => setRetryToken((current) => current + 1)}>
            Réessayer
          </button>
        </div>
      ) : loading ? (
        <div className="catalog-state" role="status">Chargement du catalogue…</div>
      ) : products?.data.length ? (
        <>
          <div className="catalog-result-line">
            <span>{products.pagination.total} PRODUIT{products.pagination.total > 1 ? "S" : ""}</span>
            {category && <button className="clear-filter" onClick={() => updateFilter("category", "")}>Effacer le filtre ×</button>}
          </div>
          <div className="product-grid">
            {products.data.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
          {products.pagination.totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination du catalogue">
              <button
                className="page-button"
                disabled={page <= 1}
                onClick={() => updateFilter("page", String(page - 1))}
              >
                ← Précédent
              </button>
              <span>Page {page} / {products.pagination.totalPages}</span>
              <button
                className="page-button"
                disabled={page >= products.pagination.totalPages}
                onClick={() => updateFilter("page", String(page + 1))}
              >
                Suivant →
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="catalog-state">
          <h2>Aucun produit trouvé.</h2>
          <p>Essayez une autre recherche ou effacez vos filtres.</p>
          <button className="button button-dark" onClick={() => setSearchParams({})}>Effacer les filtres</button>
        </div>
      )}
    </section>
  );
}

function CatalogSearch({ search, onSearch }: { search: string; onSearch: (value: string) => void }) {
  const [value, setValue] = useState(search);

  useEffect(() => {
    if (value === search) return;
    const timeout = setTimeout(() => onSearch(value), 300);
    return () => clearTimeout(timeout);
  }, [onSearch, search, value]);

  return (
    <label className="search-field">
      <span className="sr-only">Rechercher un produit</span>
      <span className="search-icon" aria-hidden="true">⌕</span>
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Rechercher un produit..."
      />
    </label>
  );
}

function ProductCard({ product }: { product: Product }) {
  const { addItem, error: cartError, dismissError } = useCart();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  async function handleAdd() {
    setAdding(true);
    setAdded(false);
    try {
      await addItem(product._id, 1);
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    } catch {
      return;
    } finally {
      setAdding(false);
    }
  }

  return (
    <article className="product-card">
      <Link to={`/products/${product._id}`} className="product-card-image-link" aria-label={`Voir ${product.name}`}>
        <ProductImage className="product-card-image" src={product.image} alt={product.name} />
        <span className="product-category">{product.category}</span>
      </Link>
      <div className="product-card-content">
        <div className="product-card-meta">
          <span>{product.brand || "NEXORA SELECT"}</span>
          <span className={product.stock > 0 ? "stock-available" : "stock-unavailable"}>
            {product.stock > 0 ? "EN STOCK" : "ÉPUISÉ"}
          </span>
        </div>
        <h2><Link to={`/products/${product._id}`}>{product.name}</Link></h2>
        <p>{product.description}</p>
        <div className="product-card-bottom">
          <span className="product-price">{formatPrice(product.price)}</span>
          <Link className="product-details-link" to={`/products/${product._id}`} aria-label={`Détails de ${product.name}`}>↗</Link>
        </div>
        <button
          className="add-cart-button"
          onClick={() => void handleAdd()}
          disabled={adding || product.stock < 1}
          aria-label={`Ajouter ${product.name} au panier`}
        >
          {adding ? "Ajout…" : added ? "Ajouté ✓" : product.stock < 1 ? "Épuisé" : "Ajouter au panier"}
        </button>
        {cartError && <p className="inline-cart-error" role="alert">{cartError} <button onClick={dismissError}>×</button></p>}
      </div>
    </article>
  );
}

function ProductDetailsPage() {
  const { id = "" } = useParams();
  const { addItem, error: cartError, dismissError } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [wishlistState, setWishlistState] = useState<{ key: string; wishlisted: boolean }>({
    key: "",
    wishlisted: false,
  });
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [wishlistError, setWishlistError] = useState("");
  const wishlistKey = `${user?.id ?? ""}:${id}`;
  const wishlisted = wishlistState.key === wishlistKey && wishlistState.wishlisted;

  useEffect(() => {
    const controller = new AbortController();
    fetchProductById(id, controller.signal)
      .then((result) => {
        setProduct(result);
        setError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!user || !id) {
      return;
    }
    let active = true;
    void fetchWishlist()
      .then((items) => {
        if (active) {
          setWishlistState({ key: wishlistKey, wishlisted: items.some((item) => item._id === id) });
        }
      })
      .catch(() => {
        if (active) setWishlistError("Impossible de charger vos favoris.");
      });
    return () => {
      active = false;
    };
  }, [id, user, wishlistKey]);

  async function handleAddToCart() {
    if (!product) return;
    setAdding(true);
    setAdded(false);
    try {
      await addItem(product._id, quantity);
      setAdded(true);
    } catch {
      return;
    } finally {
      setAdding(false);
    }
  }

  async function toggleWishlist() {
    if (!product || !user) return;
    setWishlistBusy(true);
    setWishlistError("");
    try {
      if (wishlisted) {
        await removeWishlistItem(product._id);
        setWishlistState({ key: wishlistKey, wishlisted: false });
      } else {
        await addWishlistItem(product._id);
        setWishlistState({ key: wishlistKey, wishlisted: true });
      }
    } catch {
      setWishlistError("Impossible de mettre à jour vos favoris.");
    } finally {
      setWishlistBusy(false);
    }
  }

  if (loading) return <section className="inner-page content-width catalog-state" role="status">Chargement du produit…</section>;
  if (error || !product) {
    return (
      <section className="inner-page content-width">
        <p className="eyebrow">NEXORA / PRODUIT</p>
        <h1>Produit introuvable.</h1>
        <Link className="button button-primary details-back" to="/products">Retour au catalogue</Link>
      </section>
    );
  }

  return (
    <section className="product-detail content-width">
      <Link className="back-link" to="/products">← Retour au catalogue</Link>
      <div className="product-detail-layout">
        <ProductImage className="product-detail-image" src={product.image} alt={product.name} />
        <div className="product-detail-copy">
          <p className="eyebrow"><span className="eyebrow-dot" />{product.category.toUpperCase()}</p>
          <p className="product-detail-brand">{product.brand || "NEXORA SELECT"}</p>
          <h1>{product.name}</h1>
          <p className="product-detail-description">{product.description}</p>
          <p className="product-detail-stock">{product.stock > 0 ? `${product.stock} disponible(s)` : "Indisponible"}</p>
          <p className="product-detail-price">{formatPrice(product.price)}</p>
          <div className="product-purchase-row">
            <label className="quantity-control">
              <span>Quantité</span>
              <input
                type="number"
                min="1"
                max={product.stock}
                value={quantity}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isInteger(next) && next >= 1 && next <= product.stock) setQuantity(next);
                }}
                disabled={product.stock < 1}
              />
            </label>
            <button
              className="button button-primary"
              onClick={() => void handleAddToCart()}
              disabled={adding || product.stock < 1}
            >
              {adding ? "Ajout…" : added ? "Ajouté au panier ✓" : "Ajouter au panier"}
            </button>
          </div>
          {user ? (
            <button
              className="button button-dark wishlist-action"
              onClick={() => void toggleWishlist()}
              disabled={wishlistBusy}
              aria-pressed={wishlisted}
            >
              {wishlistBusy ? "Mise à jour…" : wishlisted ? "Retirer des favoris" : "Ajouter aux favoris"}
            </button>
          ) : (
            <Link className="text-link wishlist-action" to="/login">Connectez-vous pour enregistrer ce produit</Link>
          )}
          {wishlistError && <p className="auth-error" role="alert">{wishlistError}</p>}
          {cartError && <p className="inline-cart-error detail-cart-error" role="alert">{cartError} <button onClick={dismissError}>×</button></p>}
          <div className="specification-list">
            {product.specifications.map((specification) => (
              <div key={specification.key}><span>{specification.key}</span><strong>{specification.value}</strong></div>
            ))}
          </div>
        </div>
      </div>
      <ProductReviews productId={product._id} />
    </section>
  );
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
}

function CartPage() {
  const { cart, loading, error, updateItem, removeItem, clear, dismissError } = useCart();
  const [busyItem, setBusyItem] = useState("");

  async function updateQuantity(productId: string, quantity: number) {
    setBusyItem(productId);
    try {
      await updateItem(productId, quantity);
    } catch {
      return;
    } finally {
      setBusyItem("");
    }
  }

  async function remove(productId: string) {
    setBusyItem(productId);
    try {
      await removeItem(productId);
    } catch {
      return;
    } finally {
      setBusyItem("");
    }
  }

  async function emptyCart() {
    setBusyItem("clear");
    try {
      await clear();
    } catch {
      return;
    } finally {
      setBusyItem("");
    }
  }

  return (
    <section className="inner-page content-width">
      <p className="eyebrow">
        <span className="eyebrow-dot" />
        NEXORA / VOTRE SÉLECTION
      </p>
      <h1>Votre panier</h1>
      {loading ? (
        <div className="catalog-state" role="status">Chargement du panier…</div>
      ) : error && cart.items.length === 0 ? (
        <div className="catalog-state catalog-error" role="alert">
          <h2>Panier indisponible.</h2>
          <p>{error}</p>
          <button className="button button-dark" onClick={dismissError}>Fermer</button>
        </div>
      ) : cart.items.length === 0 ? (
        <div className="empty-state">
        <div className="empty-icon" aria-hidden="true">
          ◇
        </div>
        <h2>Votre panier est encore vide.</h2>
        <p>Parcourez le catalogue pour découvrir les produits disponibles.</p>
        <Link className="button button-primary" to="/products">
          Explorer le catalogue <span aria-hidden="true">↗</span>
        </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-lines">
            {cart.items.map(({ product, quantity, lineTotal }) => (
              <article className="cart-line" key={product._id}>
                <ProductImage className="cart-line-image" src={product.image} alt={product.name} />
                <div className="cart-line-info">
                  <span className="cart-line-category">{product.category}</span>
                  <h2><Link to={`/products/${product._id}`}>{product.name}</Link></h2>
                  <span className="cart-line-unit-price">{formatPrice(product.price)} / unité</span>
                  <button
                    className="remove-cart-item"
                    onClick={() => void remove(product._id)}
                    disabled={busyItem === product._id}
                  >
                    Retirer
                  </button>
                </div>
                <div className="cart-line-end">
                  <label className="cart-quantity">
                    <span className="sr-only">Quantité de {product.name}</span>
                    <button
                      onClick={() => void updateQuantity(product._id, quantity - 1)}
                      disabled={quantity <= 1 || busyItem === product._id}
                      aria-label={`Diminuer quantité de ${product.name}`}
                    >−</button>
                    <input
                      type="number"
                      min="1"
                      max={product.stock}
                      value={quantity}
                      disabled={busyItem === product._id}
                      aria-label={`Quantité de ${product.name}`}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        if (Number.isInteger(next) && next >= 1 && next <= product.stock) {
                          void updateQuantity(product._id, next);
                        }
                      }}
                    />
                    <button
                      onClick={() => void updateQuantity(product._id, quantity + 1)}
                      disabled={quantity >= product.stock || busyItem === product._id}
                      aria-label={`Augmenter quantité de ${product.name}`}
                    >+</button>
                  </label>
                  <strong>{formatPrice(lineTotal)}</strong>
                </div>
              </article>
            ))}
          </div>
          {error && <p className="inline-cart-error" role="alert">{error} <button onClick={dismissError}>×</button></p>}
          <aside className="cart-summary">
            <div className="cart-summary-label">
              <span>RÉCAPITULATIF</span>
              <button onClick={() => void emptyCart()} disabled={busyItem === "clear"}>Vider le panier</button>
            </div>
            <div className="cart-summary-row"><span>Articles ({cart.itemCount})</span><strong>{formatPrice(cart.totalAmount)}</strong></div>
            <div className="cart-summary-row cart-total"><span>Total</span><strong>{formatPrice(cart.totalAmount)}</strong></div>
            <p className="cart-stock-note">Disponibilité vérifiée selon le stock actuel.</p>
            <Link className="button button-primary checkout-placeholder" to="/checkout">
              Continuer vers le paiement <span aria-hidden="true">↗</span>
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}

function NotFoundPage() {
  return (
    <section className="inner-page not-found content-width">
      <p className="eyebrow">ERREUR / 404</p>
      <h1>Cette page n’existe pas.</h1>
      <p className="inner-description">
        Le lien est peut-être incorrect ou la page a été déplacée.
      </p>
      <Link className="button button-primary" to="/">
        Retour à l’accueil <span aria-hidden="true">↗</span>
      </Link>
    </section>
  );
}

export function AppRoutes() {
  return <Layout />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <AppRoutes />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
