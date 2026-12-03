import { useEffect, useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { isAxiosError } from "axios";
import { Link } from "react-router-dom";
import {
  createOrderPaymentIntent,
  fetchCheckoutStatus,
  quoteOrder,
  type OrderQuote,
  type PaymentIntentDetails,
} from "../api/orders";
import { getCartId } from "../api/client";
import { useCart } from "../context/useCart";
import { isStripeConfigured, stripePromise } from "../lib/stripe";

function getIdempotencyKey(cartSignature: string, couponCode?: string): string {
  const storageKey = `nexora-checkout:${getCartId()}:${cartSignature}:${couponCode || "none"}`;
  let key = sessionStorage.getItem(storageKey);
  if (!key) {
    key = crypto.randomUUID();
    sessionStorage.setItem(storageKey, key);
  }
  return key;
}

function CheckoutPaymentForm({
  order,
  cartSignature,
  couponCode,
}: {
  order: PaymentIntentDetails;
  cartSignature: string;
  couponCode?: string;
}) {
  const { reload } = useCart();
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const result = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
        confirmParams: { return_url: `${window.location.origin}/checkout` },
      });
      if (result.error) {
        setError(result.error.message || "Le paiement n’a pas pu être confirmé.");
      } else if (result.paymentIntent?.status === "succeeded") {
        let confirmed = false;
        for (let attempt = 0; attempt < 15; attempt += 1) {
          try {
            const status = await fetchCheckoutStatus(
              order.orderId,
              getIdempotencyKey(cartSignature, couponCode),
            );
            if (status.status === "paid") {
              await reload();
              confirmed = true;
              break;
            }
            if (status.status === "failed" || status.status === "cancelled") break;
          } catch {
            break;
          }
          await new Promise((resolve) => window.setTimeout(resolve, 1000));
        }
        setMessage(confirmed
          ? "Paiement confirmé. Votre panier a été vidé."
          : "Paiement envoyé. La confirmation définitive de la commande est en attente.");
      } else {
        setMessage("Votre authentification de paiement a été prise en compte.");
      }
    } catch {
      setError("Une erreur est survenue pendant le paiement. Réessayez.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="payment-form" onSubmit={(event) => void submit(event)}>
      <PaymentElement />
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && <p className="payment-success" role="status">{message}</p>}
      <button className="button button-primary auth-submit" disabled={!stripe || submitting}>
        {submitting ? "Traitement…" : "Payer"}
      </button>
      <p className="payment-note">Paiement traité par Stripe. Les informations de carte ne transitent pas par Nexora.</p>
      <span className="sr-only">Commande {order.orderId}</span>
    </form>
  );
}

export function CheckoutPage() {
  const { cart, loading: cartLoading } = useCart();
  const cartSignature = cart.items
    .map(({ product, quantity }) => `${product._id}:${quantity}:${product.price}`)
    .sort()
    .join("|");
  const [checkoutState, setCheckoutState] = useState<{
    signature: string;
    couponCode?: string;
    status: "ready" | "error";
    order?: PaymentIntentDetails;
    error?: string;
  }>({ signature: "", status: "error" });
  const [quoteState, setQuoteState] = useState<{
    signature: string;
    couponCode?: string;
    status: "ready" | "error";
    quote?: OrderQuote;
    error?: string;
  }>({ signature: "", status: "error" });
  const [couponDraft, setCouponDraft] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  useEffect(() => {
    if (cartLoading || cart.items.length === 0) {
      return;
    }
    let active = true;
    if (!isStripeConfigured) return;
    void quoteOrder()
      .then((quote) => {
        if (active) {
          setQuoteState({ signature: cartSignature, status: "ready", quote });
        }
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (isAxiosError<{ error?: string }>(requestError)) {
          setQuoteState({
            signature: cartSignature,
            status: "error",
            error: requestError.response?.data?.error || "Impossible de préparer le paiement.",
          });
        } else {
          setQuoteState({
            signature: cartSignature,
            status: "error",
            error: "Impossible de préparer le paiement.",
          });
        }
      })
    return () => {
      active = false;
    };
  }, [cart.items.length, cartLoading, cartSignature]);

  const quoteMatchesCart = quoteState.signature === cartSignature && quoteState.status === "ready";
  const quote = quoteMatchesCart && quoteState.quote ? quoteState.quote : {
    subtotal: cart.totalAmount,
    discount: 0,
    total: cart.totalAmount,
  };
  const orderMatchesCart = checkoutState.signature === cartSignature &&
    checkoutState.couponCode === quote.couponCode &&
    checkoutState.status === "ready";
  const order = orderMatchesCart ? checkoutState.order : null;
  const error = checkoutState.signature === cartSignature &&
    checkoutState.couponCode === quote.couponCode &&
    checkoutState.status === "error"
    ? checkoutState.error
    : "";

  if (cartLoading) {
    return <section className="inner-page content-width"><p role="status">Préparation du paiement…</p></section>;
  }
  if (cart.items.length === 0) {
    return (
      <section className="inner-page content-width">
        <p className="eyebrow">NEXORA / PAIEMENT</p>
        <h1>Votre panier est vide.</h1>
        <Link className="button button-primary" to="/products">Retour au catalogue</Link>
      </section>
    );
  }

  return (
    <section className="inner-page content-width checkout-page">
      <p className="eyebrow"><span className="eyebrow-dot" />NEXORA / PAIEMENT SÉCURISÉ</p>
      <h1>Finaliser la commande.</h1>
      <div className="checkout-layout">
        <div className="checkout-payment">
          {!isStripeConfigured ? (
            <div className="checkout-unavailable" role="status">
              <h2>Paiement Stripe non configuré.</h2>
              <p>Ajoutez une clé publiable Stripe de test à <code>frontend/.env</code>, puis redémarrez Vite.</p>
            </div>
          ) : error ? (
            <div className="checkout-unavailable" role="alert">
              <h2>Impossible de préparer le paiement.</h2>
              <p>{error}</p>
            </div>
          ) : (
            <>
              <form
                className="coupon-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!couponDraft.trim() || order) return;
                  setQuoteLoading(true);
                  void quoteOrder(couponDraft.trim())
                    .then((nextQuote) => {
                      setQuoteState({ signature: cartSignature, status: "ready", quote: nextQuote });
                      setCheckoutState({ signature: "", status: "error" });
                    })
                    .catch((requestError: unknown) => {
                      const message = isAxiosError<{ error?: string }>(requestError)
                        ? requestError.response?.data?.error || "Code promotionnel invalide."
                        : "Impossible de vérifier le code promotionnel.";
                      setQuoteState({ signature: cartSignature, status: "error", error: message });
                    })
                    .finally(() => setQuoteLoading(false));
                }}
              >
                <label htmlFor="coupon-code">Code promotionnel</label>
                <div className="coupon-input-row">
                  <input
                    id="coupon-code"
                    maxLength={32}
                    onChange={(event) => setCouponDraft(event.target.value.toUpperCase())}
                    value={couponDraft}
                    disabled={Boolean(order) || quoteLoading}
                  />
                  <button className="button button-dark" disabled={!couponDraft.trim() || Boolean(order) || quoteLoading}>
                    {quoteLoading ? "Vérification…" : "Appliquer"}
                  </button>
                </div>
                {quote.couponCode && <p className="payment-success" role="status">Code {quote.couponCode} appliqué.</p>}
                {quoteState.signature === cartSignature && quoteState.status === "error" && (
                  <p className="auth-error" role="alert">{quoteState.error}</p>
                )}
              </form>
              {order && stripePromise ? (
                <Elements
                  key={order.clientSecret}
                  stripe={stripePromise}
                  options={{ clientSecret: order.clientSecret, appearance: { theme: "stripe" } }}
                >
                  <CheckoutPaymentForm
                    order={order}
                    cartSignature={cartSignature}
                    couponCode={quote.couponCode}
                  />
                </Elements>
              ) : (
                <button
                  className="button button-primary auth-submit"
                  onClick={() => {
                    if (!quoteMatchesCart || paymentLoading) return;
                    setPaymentLoading(true);
                    void createOrderPaymentIntent(
                      getIdempotencyKey(cartSignature, quote.couponCode),
                      quote.couponCode,
                    )
                      .then((paymentIntent) => setCheckoutState({
                        signature: cartSignature,
                        couponCode: quote.couponCode,
                        status: "ready",
                        order: paymentIntent,
                      }))
                      .catch((requestError: unknown) => {
                        const message = isAxiosError<{ error?: string }>(requestError)
                          ? requestError.response?.data?.error || "Impossible de préparer le paiement."
                          : "Impossible de préparer le paiement.";
                        setCheckoutState({
                          signature: cartSignature,
                          couponCode: quote.couponCode,
                          status: "error",
                          error: message,
                        });
                      })
                      .finally(() => setPaymentLoading(false));
                  }}
                  disabled={!quoteMatchesCart || quoteLoading || paymentLoading}
                >
                  {paymentLoading ? "Préparation…" : "Continuer vers le paiement"}
                </button>
              )}
            </>
          )}
        </div>
        <aside className="cart-summary">
          <div className="cart-summary-label"><span>VOTRE COMMANDE</span></div>
          {cart.items.map(({ product, quantity, lineTotal }) => (
            <div className="cart-summary-row" key={product._id}>
              <span>{product.name} × {quantity}</span>
              <strong>{formatPrice(lineTotal)}</strong>
            </div>
          ))}
          {quote.discount > 0 && (
            <>
              <div className="cart-summary-row"><span>Sous-total</span><strong>{formatPrice(quote.subtotal)}</strong></div>
              <div className="cart-summary-row"><span>Réduction {quote.couponCode}</span><strong>−{formatPrice(quote.discount)}</strong></div>
            </>
          )}
          <div className="cart-summary-row cart-total">
            <span>Total</span><strong>{formatPrice(order?.amount ? order.amount / 100 : quote.total)}</strong>
          </div>
          <Link className="text-link" to="/cart">Retour au panier</Link>
        </aside>
      </div>
    </section>
  );
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
}
