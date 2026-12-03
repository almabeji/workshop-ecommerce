import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Link } from "react-router-dom";
import { fetchProductReviews, submitProductReview, type ProductReview, type ProductReviewSummary } from "../api/reviews";
import { useAuth } from "../context/useAuth";

export function ProductReviews({ productId }: { productId: string }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [summary, setSummary] = useState<ProductReviewSummary>({ average: 0, count: 0 });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchProductReviews(productId)
      .then((result) => {
        if (!active) return;
        setReviews(result.reviews);
        setSummary(result.summary);
      })
      .catch(() => {
        if (active) setError("Les avis ne sont pas disponibles.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await submitProductReview(productId, { rating, comment });
      setComment("");
      const result = await fetchProductReviews(productId);
      setReviews(result.reviews);
      setSummary(result.summary);
    } catch (requestError) {
      setError(
        isAxiosError<{ error?: string }>(requestError)
          ? requestError.response?.data?.error || "Impossible d’envoyer votre avis."
          : "Impossible d’envoyer votre avis.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="review-panel" aria-labelledby="reviews-title">
      <h2 id="reviews-title">
        Avis clients {summary.count > 0 && `· ${summary.average.toFixed(1)}/5 (${summary.count})`}
      </h2>
      {loading ? (
        <p role="status">Chargement des avis…</p>
      ) : reviews.length ? (
        <div className="review-list">
          {reviews.map((review) => (
            <article className="review-card" key={review._id}>
              <div className="review-meta">
                <strong>{review.user?.name || "Client Nexora"}</strong>
                <span aria-label={`${review.rating} sur 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
              </div>
              <p>{review.comment}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="payment-note">Aucun avis pour le moment.</p>
      )}
      {user ? (
        <form className="review-form" onSubmit={(event) => void submit(event)}>
          <label>
            Votre note
            <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
            </select>
          </label>
          <label>
            Votre avis
            <textarea
              minLength={3}
              maxLength={1000}
              required
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-dark" disabled={submitting}>
            {submitting ? "Envoi…" : "Publier mon avis"}
          </button>
          <p className="payment-note">Un achat payé de ce produit est requis pour publier un avis.</p>
        </form>
      ) : (
        <p className="payment-note"><Link to="/login">Connectez-vous</Link> pour publier un avis après votre achat.</p>
      )}
    </section>
  );
}
