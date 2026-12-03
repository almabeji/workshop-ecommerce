import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Link, Navigate } from "react-router-dom";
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
import type { AdminCoupon } from "../api/admin";
import { useAuth } from "../context/useAuth";
import type { AdminCustomer, AdminOrder } from "../types/auth";
import type { AdminDashboardSummary } from "../types/auth";
import type { Product } from "../types/product";

const EMPTY_SUMMARY: AdminDashboardSummary = {
  productCount: 0,
  customerCount: 0,
  orderCount: 0,
  lowStockCount: 0,
};

export function AdminDashboardPage() {
  const { user, loading, logout } = useAuth();
  const [summary, setSummary] = useState<AdminDashboardSummary>(EMPTY_SUMMARY);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dataLoading, setDataLoading] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [activeTab, setActiveTab] = useState<"products" | "orders" | "customers" | "coupons">("products");

  useEffect(() => {
    if (!user || user.role !== "admin") return;
    let active = true;
    void Promise.all([
      fetchAdminDashboard(),
      fetchAdminProducts(),
      fetchAdminOrders(),
      fetchAdminCustomers(),
      fetchAdminCoupons(),
    ])
      .then(([dashboard, nextProducts, nextOrders, nextCustomers, nextCoupons]) => {
        if (!active) return;
        setSummary(dashboard);
        setProducts(nextProducts);
        setOrders(nextOrders);
        setCustomers(nextCustomers);
        setCoupons(nextCoupons);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (isAxiosError(requestError) && requestError.response?.status === 403) {
          setError("Accès administrateur refusé.");
        } else {
          setError("Le tableau de bord est indisponible. Réessayez.");
        }
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return <section className="inner-page content-width"><p role="status">Vérification de la session…</p></section>;
  }
  if (!user) return <Navigate to="/admin/login" replace />;
  if (user.role !== "admin") return <Navigate to="/account" replace />;

  const cards = [
    ["Produits", summary.productCount],
    ["Clients", summary.customerCount],
    ["Commandes", summary.orderCount],
    ["Produits à vérifier (stock ≤ 5)", summary.lowStockCount],
  ] as const;

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    setNotice("");
    setSavingProduct(true);
    try {
      const input = {
        name: String(values.get("name")),
        description: String(values.get("description")),
        price: Number(values.get("price")),
        category: String(values.get("category")),
        stock: Number(values.get("stock")),
        image: String(values.get("image")),
      };
      if (editingProduct) {
        const updated = await updateAdminProduct(editingProduct._id, input);
        setProducts((current) => current
          .map((item) => item._id === updated._id ? updated : item)
          .sort((a, b) => a.name.localeCompare(b.name)));
        setSummary((current) => ({
          ...current,
          lowStockCount: current.lowStockCount +
            Number(updated.stock <= 5) - Number(editingProduct.stock <= 5),
        }));
        setEditingProduct(null);
        setNotice("Produit mis à jour.");
      } else {
        const product = await createAdminProduct(input);
        setProducts((current) => [...current, product].sort((a, b) => a.name.localeCompare(b.name)));
        setSummary((current) => ({
          ...current,
          productCount: current.productCount + 1,
          lowStockCount: current.lowStockCount + Number(product.stock <= 5),
        }));
        setNotice("Produit créé.");
      }
      form.reset();
    } catch (requestError) {
      setError(isAxiosError(requestError) && requestError.response?.status === 403
        ? "Accès administrateur refusé."
        : "Impossible d’enregistrer le produit.");
    } finally {
      setSavingProduct(false);
    }
  }

  async function removeProduct(product: Product) {
    if (!window.confirm(`Supprimer le produit « ${product.name} » ?`)) return;
    setError("");
    setNotice("");
    try {
      await deleteAdminProduct(product._id);
      setProducts((current) => current.filter((item) => item._id !== product._id));
      setSummary((current) => ({
        ...current,
        productCount: current.productCount - 1,
        lowStockCount: current.lowStockCount - Number(product.stock <= 5),
      }));
      if (editingProduct?._id === product._id) setEditingProduct(null);
      setNotice("Produit supprimé.");
    } catch (requestError) {
      setError(isAxiosError<{ error?: string }>(requestError)
        ? requestError.response?.data?.error || "Impossible de supprimer le produit."
        : "Impossible de supprimer le produit.");
    }
  }

  async function advanceOrder(order: AdminOrder) {
    const nextStatus = {
      unfulfilled: "processing",
      processing: "shipped",
      shipped: "delivered",
    } as const;
    if (order.status !== "paid" || order.fulfillmentStatus === "delivered") return;
    const next = nextStatus[order.fulfillmentStatus as keyof typeof nextStatus];
    if (!next) return;
    setError("");
    setNotice("");
    try {
      await updateAdminOrderFulfillment(order._id, next);
      setOrders((current) => current.map((item) => item._id === order._id
        ? { ...item, fulfillmentStatus: next }
        : item));
      setNotice(`Commande ${order._id.slice(-8)} : ${next}.`);
    } catch {
      setError("Impossible de mettre à jour le suivi de la commande.");
    }
  }

  async function toggleCustomer(customer: AdminCustomer) {
    setError("");
    setNotice("");
    try {
      const updated = await updateAdminCustomerStatus(customer._id, !customer.isActive);
      setCustomers((current) => current.map((item) => item._id === updated._id ? updated : item));
      setNotice(updated.isActive ? "Compte client réactivé." : "Compte client désactivé.");
    } catch {
      setError("Impossible de modifier l’accès de ce compte client.");
    }
  }

  async function saveStock(product: Product) {
    const rawStock = stockDrafts[product._id] ?? String(product.stock);
    const stock = Number(rawStock);
    if (rawStock.trim() === "" || !Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
      setError("Le stock doit être un nombre entier positif.");
      return;
    }
    setError("");
    setNotice("");
    try {
      const updated = await updateAdminProductStock(product._id, stock);
      setProducts((current) => current.map((item) => item._id === updated._id ? updated : item));
      setSummary((current) => ({
        ...current,
        lowStockCount:
          current.lowStockCount +
          Number(updated.stock <= 5) -
          Number(product.stock <= 5),
      }));
      setStockDrafts((current) => ({ ...current, [product._id]: String(updated.stock) }));
      setNotice(`Stock de ${updated.name} mis à jour.`);
    } catch (requestError) {
      setError(isAxiosError(requestError) && requestError.response?.status === 403
        ? "Accès administrateur refusé."
        : "Impossible de mettre à jour le stock.");
    }
  }

  async function submitCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const discountTypeValue = String(values.get("discountType"));
    if (discountTypeValue !== "percentage" && discountTypeValue !== "fixed") {
      setError("Type de réduction invalide.");
      return;
    }
    setError("");
    setNotice("");
    try {
      const coupon = await createAdminCoupon({
        code: String(values.get("code")),
        discountType: discountTypeValue,
        discountValue: Number(values.get("discountValue")),
        minimumOrderAmount: Number(values.get("minimumOrderAmount") || 0),
      });
      setCoupons((current) => [coupon, ...current]);
      form.reset();
      setNotice(`Code promotionnel ${coupon.code} créé.`);
    } catch (requestError) {
      setError(isAxiosError<{ error?: string }>(requestError)
        ? requestError.response?.data?.error || "Impossible de créer le code promotionnel."
        : "Impossible de créer le code promotionnel.");
    }
  }

  return (
    <section className="inner-page content-width admin-page">
      <p className="eyebrow"><span className="eyebrow-dot" />NEXORA / ADMINISTRATION</p>
      <div className="admin-heading">
        <div>
          <h1>Tableau de bord.</h1>
          <p className="inner-description">Connecté en tant que {user.email}</p>
        </div>
        <button className="button button-dark" onClick={logout}>Se déconnecter</button>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="admin-summary-grid">
        {cards.map(([label, count]) => (
          <article className="admin-summary-card" key={label}>
            <span>{label}</span>
            <strong>{count}</strong>
          </article>
        ))}
      </div>
      {dataLoading && <p role="status">Chargement des données d’administration…</p>}
      <nav className="admin-tabs" aria-label="Outils d’administration">
        <button className={activeTab === "products" ? "active" : ""} onClick={() => setActiveTab("products")}>Produits et stocks</button>
        <button className={activeTab === "orders" ? "active" : ""} onClick={() => setActiveTab("orders")}>Commandes</button>
        <button className={activeTab === "customers" ? "active" : ""} onClick={() => setActiveTab("customers")}>Clients</button>
        <button className={activeTab === "coupons" ? "active" : ""} onClick={() => setActiveTab("coupons")}>Promotions</button>
      </nav>
      {notice && <p className="admin-success" role="status">{notice}</p>}
      {activeTab === "products" && (
        <div className="admin-management">
          <div className="admin-notice admin-data-panel">
            <h2>{editingProduct ? `Modifier ${editingProduct.name}` : "Ajouter un produit"}</h2>
            <form
              className="admin-product-form"
              key={editingProduct?._id ?? "new-product"}
              onSubmit={(event) => void submitProduct(event)}
            >
              <label>Nom<input name="name" minLength={2} maxLength={120} defaultValue={editingProduct?.name} required /></label>
              <label>Description<input name="description" minLength={2} maxLength={2000} defaultValue={editingProduct?.description} required /></label>
              <label>Prix (€)<input name="price" type="number" min="0" max="1000000" step="0.01" defaultValue={editingProduct?.price} required /></label>
              <label>Catégorie<input name="category" maxLength={60} defaultValue={editingProduct?.category} required /></label>
              <label>Stock initial<input name="stock" type="number" min="0" max="1000000" step="1" defaultValue={editingProduct?.stock} required /></label>
              <label>URL de l’image<input name="image" type="url" maxLength={2048} defaultValue={editingProduct?.image} required /></label>
              <button className="button button-primary" disabled={savingProduct}>
                {savingProduct ? "Enregistrement…" : editingProduct ? "Enregistrer les modifications" : "Créer le produit"}
              </button>
              {editingProduct && (
                <button type="button" className="admin-small-button" onClick={() => setEditingProduct(null)}>
                  Annuler
                </button>
              )}
            </form>
          </div>
          <div className="admin-notice admin-data-panel">
            <h2>Inventaire</h2>
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead><tr><th>Produit</th><th>Catégorie</th><th>Prix</th><th>Stock</th><th>Action</th></tr></thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product._id}>
                      <td>{product.name}</td>
                      <td>{product.category}</td>
                      <td>{formatPrice(product.price)}</td>
                      <td>
                        <input
                          aria-label={`Stock ${product.name}`}
                          type="number"
                          min="0"
                          max="1000000"
                          step="1"
                          value={stockDrafts[product._id] ?? String(product.stock)}
                          onChange={(event) => setStockDrafts((current) => ({
                            ...current,
                            [product._id]: event.target.value,
                          }))}
                        />
                      </td>
                      <td>
                        <button className="admin-small-button" onClick={() => void saveStock(product)}>Enregistrer</button>
                        <button className="admin-small-button" onClick={() => setEditingProduct(product)}>Modifier</button>
                        <button className="admin-small-button" onClick={() => void removeProduct(product)}>Supprimer</button>
                      </td>
                    </tr>
                  ))}
                  {products.length === 0 && <tr><td colSpan={5}>Aucun produit.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {activeTab === "orders" && (
        <div className="admin-notice admin-data-panel">
          <h2>Commandes récentes</h2>
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>Référence</th><th>Client</th><th>Articles</th><th>Total</th><th>Paiement</th><th>Préparation</th></tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td>{order._id.slice(-8)}</td>
                    <td>{order.user?.email ?? "Invité"}</td>
                    <td>{order.items.reduce((count, item) => count + item.quantity, 0)}</td>
                    <td>{formatPrice(order.totalAmount)}</td>
                    <td>{order.status}</td>
                    <td>
                      <span>{order.fulfillmentStatus}</span>
                      {order.status === "paid" && order.fulfillmentStatus !== "delivered" && (
                        <button className="admin-small-button" onClick={() => void advanceOrder(order)}>
                          {order.fulfillmentStatus === "unfulfilled" ? "Préparer" : order.fulfillmentStatus === "processing" ? "Expédier" : "Livrer"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && <tr><td colSpan={6}>Aucune commande.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {activeTab === "customers" && (
        <div className="admin-notice admin-data-panel">
          <h2>Comptes clients</h2>
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>Nom</th><th>Adresse e-mail</th><th>Inscription</th><th>Accès</th></tr></thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer._id}>
                    <td>{customer.name}</td>
                    <td>{customer.email}</td>
                    <td>{new Date(customer.createdAt).toLocaleDateString("fr-FR")}</td>
                    <td>
                      <span>{customer.isActive ? "Actif" : "Désactivé"}</span>
                      <button className="admin-small-button" onClick={() => void toggleCustomer(customer)}>
                        {customer.isActive ? "Désactiver" : "Réactiver"}
                      </button>
                    </td>
                  </tr>
                ))}
                {customers.length === 0 && <tr><td colSpan={4}>Aucun client.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {activeTab === "coupons" && (
        <div className="admin-management">
          <div className="admin-notice admin-data-panel">
            <h2>Créer un code promotionnel</h2>
            <form className="admin-coupon-form" onSubmit={(event) => void submitCoupon(event)}>
              <label>Code<input name="code" minLength={3} maxLength={32} pattern="[A-Za-z0-9_-]+" required /></label>
              <label>
                Type de réduction
                <select name="discountType" defaultValue="percentage">
                  <option value="percentage">Pourcentage</option>
                  <option value="fixed">Montant fixe (€)</option>
                </select>
              </label>
              <label>Valeur<input name="discountValue" type="number" min="0.01" max="1000000" step="0.01" required /></label>
              <label>Minimum de commande (€)<input name="minimumOrderAmount" type="number" min="0" max="1000000" step="0.01" defaultValue="0" /></label>
              <button className="button button-primary">Créer le code</button>
            </form>
          </div>
          <div className="admin-coupon-list">
            {coupons.map((coupon) => (
              <article className="admin-coupon-card" key={coupon._id}>
                <strong>{coupon.code}</strong>
                <span>
                  {coupon.discountType === "percentage"
                    ? `${coupon.discountValue}%`
                    : formatPrice(coupon.discountValue)}
                  {coupon.minimumOrderAmount > 0 && ` · minimum ${formatPrice(coupon.minimumOrderAmount)}`}
                </span>
              </article>
            ))}
            {coupons.length === 0 && <p className="payment-note">Aucun code promotionnel.</p>}
          </div>
        </div>
      )}
      <div className="admin-notice admin-catalog-link">
        <Link className="text-link" to="/products">Ouvrir le catalogue <span aria-hidden="true">↗</span></Link>
      </div>
    </section>
  );
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
}
