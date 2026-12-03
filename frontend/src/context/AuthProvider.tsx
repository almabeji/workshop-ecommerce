import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCurrentUser, loginUser, registerUser } from "../api/auth";
import type { AuthCredentials, AuthUser, RegistrationDetails } from "../types/auth";
import { AuthContext, type AuthContextValue } from "./auth-context";

const TOKEN_STORAGE_KEY = "nexora-access-token";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const saveSession = useCallback((session: { user: AuthUser; token: string }): AuthUser => {
    localStorage.setItem(TOKEN_STORAGE_KEY, session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const login = useCallback(async (credentials: AuthCredentials) => {
    return saveSession(await loginUser(credentials));
  }, [saveSession]);

  const register = useCallback(async (details: RegistrationDetails) => {
    return saveSession(await registerUser(details));
  }, [saveSession]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!localStorage.getItem(TOKEN_STORAGE_KEY)) {
        setLoading(false);
        return;
      }

      void fetchCurrentUser()
        .then(setUser)
        .catch(() => {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setUser(null);
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login,
    register,
    logout,
  }), [user, loading, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
