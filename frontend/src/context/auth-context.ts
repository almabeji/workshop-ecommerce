import { createContext } from "react";
import type { AuthCredentials, AuthUser, RegistrationDetails } from "../types/auth";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (credentials: AuthCredentials) => Promise<AuthUser>;
  register: (details: RegistrationDetails) => Promise<AuthUser>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
