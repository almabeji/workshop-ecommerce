import { useEffect, useState } from "react";
import { fetchMyOrders, type CustomerOrder } from "../api/orders";
import { fetchNotifications, markNotificationRead, type CustomerNotification } from "../api/notifications";

export function AccountActivity() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([fetchMyOrders(), fetchNotifications()])
      .then(([nextOrders, nextNotifications]) => {
        if (!active) return;
        setOrders(nextOrders);
        setNotifications(nextNotifications);
      })
      .catch(() => {
        if (active) setError("Le suivi des commandes est temporairement indisponible.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function markRead(notification: CustomerNotification) {
    if (notification.readAt) return;
    try {
      const updated = await markNotificationRead(notification._id);
      setNotifications((current) => current.map((item) => item._id === updated._id ? updated : item));
    } catch {
      setError("Impossible de mettre à jour la notification.");
    }
  }

  return (
    <div className="account-activity-content">
      {error && <p className="auth-error" role="alert">{error}</p>}
      <section className="account-activity-panel">
        <h2>Suivi de mes commandes</h2>
        {orders.length ? (
          <div className="account-order-list">
            {orders.map((order) => (
              <article className="account-order-card" key={order._id}>
                <div className="account-order-heading">
                  <strong>Commande du {formatDate(order.createdAt)}</strong>
                  <span className="account-order-status">{statusLabel(order.status)}</span>
                </div>
                <p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
                <p>Total : {formatPrice(order.totalAmount)}</p>
                <p>Préparation : {fulfillmentLabel(order.fulfillmentStatus)}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="payment-note">Aucune commande enregistrée.</p>
        )}
      </section>
      <section className="account-activity-panel">
        <h2>Notifications</h2>
        {notifications.length ? (
          <div className="notification-list">
            {notifications.map((notification) => (
              <article className={`notification-card${notification.readAt ? "" : " unread"}`} key={notification._id}>
                <div className="notification-heading">
                  <strong>{notification.type === "order_paid" ? "Paiement confirmé" : "Mise à jour de paiement"}</strong>
                  {!notification.readAt && (
                    <button className="text-link" onClick={() => void markRead(notification)}>Marquer comme lu</button>
                  )}
                </div>
                <p>{notification.message}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="payment-note">Aucune notification.</p>
        )}
      </section>
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(value));
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
}

function statusLabel(status: CustomerOrder["status"]): string {
  return {
    pending: "en attente",
    paid: "payée",
    failed: "paiement échoué",
    cancelled: "annulée",
  }[status];
}

function fulfillmentLabel(status: CustomerOrder["fulfillmentStatus"]): string {
  return {
    unfulfilled: "en attente",
    processing: "en préparation",
    shipped: "expédiée",
    delivered: "livrée",
  }[status];
}
