import axios from "axios";

const configuredUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
const normalizedUrl = configuredUrl.replace(/\/+$/, "");
const apiBaseUrl = normalizedUrl.endsWith("/api") ? normalizedUrl : `${normalizedUrl}/api`;

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10_000,
  headers: { Accept: "application/json" },
});
