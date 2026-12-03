import { apiClient } from "./client";

export interface ProductReview {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  user: { name: string } | null;
}

export interface ProductReviewSummary {
  average: number;
  count: number;
}

export async function fetchProductReviews(productId: string): Promise<{
  reviews: ProductReview[];
  summary: ProductReviewSummary;
}> {
  const response = await apiClient.get<{
    data: ProductReview[];
    summary: ProductReviewSummary;
  }>(`/products/${encodeURIComponent(productId)}/reviews`);
  return { reviews: response.data.data, summary: response.data.summary };
}

export async function submitProductReview(
  productId: string,
  review: { rating: number; comment: string },
): Promise<void> {
  await apiClient.post(`/products/${encodeURIComponent(productId)}/reviews`, review);
}
