import { apiClient } from "./client";
import type { AuthCredentials, AuthUser, RegistrationDetails } from "../types/auth";

interface SessionResponse {
  data: {
    user: AuthUser;
    token: string;
  };
}

interface CurrentUserResponse {
  data: {
    user: AuthUser;
  };
}

export async function registerUser(details: RegistrationDetails): Promise<SessionResponse["data"]> {
  const response = await apiClient.post<SessionResponse>("/auth/register", details);
  return response.data.data;
}

export async function loginUser(credentials: AuthCredentials): Promise<SessionResponse["data"]> {
  const response = await apiClient.post<SessionResponse>("/auth/login", credentials);
  return response.data.data;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const response = await apiClient.get<CurrentUserResponse>("/auth/me");
  return response.data.data.user;
}
