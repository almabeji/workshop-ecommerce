import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import type { AuthCredentials, RegistrationDetails } from "../types/auth";
import { AccountActivity } from "./AccountActivity";

function getErrorMessage(error: unknown): string {
  if (
    isAxiosError<{ error?: string }>(error) &&
    typeof error.response?.data?.error === "string"
  ) {
    return error.response.data.error;
  }
  return "Une erreur est survenue. Veuillez réessayer.";
}

function AuthForm({ mode }: { mode: "login" | "register" | "adminLogin" }) {
  const { login, register, user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isRegistration = mode === "register";
  const isAdminLogin = mode === "adminLogin";

  if (!loading && user && !(isAdminLogin && user.role !== "admin")) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/account"} replace />;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegistration) {
        await register({ name, email, password } satisfies RegistrationDetails);
      } else {
        const signedInUser = await login({ email, password } satisfies AuthCredentials);
        if (isAdminLogin && signedInUser.role !== "admin") {
          logout();
          setError("Ce compte ne possède pas les droits administrateur.");
          return;
        }
      }
      navigate(isAdminLogin ? "/admin" : "/account");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="inner-page content-width auth-page">
      <p className="eyebrow"><span className="eyebrow-dot" />NEXORA / {isAdminLogin ? "ADMINISTRATION" : "COMPTE CLIENT"}</p>
      <h1>{isRegistration ? "Créer un compte." : isAdminLogin ? "Espace administrateur." : "Ravi de vous revoir."}</h1>
      <p className="inner-description">
        {isRegistration
          ? "Créez votre espace client pour retrouver vos informations."
          : isAdminLogin
            ? "Connectez-vous avec un compte administrateur autorisé."
            : "Connectez-vous à votre espace client Nexora."}
      </p>
      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        {isRegistration && (
          <label>
            Nom complet
            <input
              autoComplete="name"
              minLength={2}
              maxLength={80}
              name="name"
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
        )}
        <label>
          Adresse e-mail
          <input
            autoComplete="email"
            maxLength={254}
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>
        <label>
          Mot de passe
          <input
            autoComplete={isRegistration ? "new-password" : "current-password"}
            maxLength={72}
            minLength={8}
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {isRegistration && <span className="auth-hint">8 caractères minimum.</span>}
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" disabled={submitting || loading}>
          {submitting ? "Veuillez patienter…" : isRegistration ? "Créer mon compte" : "Se connecter"}
        </button>
      </form>
      {!isAdminLogin && (
        <p className="auth-switch">
          {isRegistration ? "Vous avez déjà un compte ?" : "Nouveau chez Nexora ?"}{" "}
          <Link to={isRegistration ? "/login" : "/register"}>
            {isRegistration ? "Se connecter" : "Créer un compte"}
          </Link>
        </p>
      )}
    </section>
  );
}

export function LoginPage() {
  return <AuthForm mode="login" />;
}

export function RegisterPage() {
  return <AuthForm mode="register" />;
}

export function AdminLoginPage() {
  return <AuthForm mode="adminLogin" />;
}

export function AccountPage() {
  const { user, loading, logout } = useAuth();
  if (loading) {
    return <section className="inner-page content-width"><p role="status">Chargement du compte…</p></section>;
  }
  if (!user) return <Navigate to="/login" replace />;

  return (
    <section className="inner-page content-width auth-page">
      <p className="eyebrow"><span className="eyebrow-dot" />NEXORA / MON ESPACE</p>
      <h1>Bonjour, {user.name}.</h1>
      <div className="account-card">
        <h2>Informations du compte</h2>
        <dl>
          <div><dt>Nom</dt><dd>{user.name}</dd></div>
          <div><dt>Adresse e-mail</dt><dd>{user.email}</dd></div>
          <div><dt>Type de compte</dt><dd>{user.role === "admin" ? "Administrateur" : "Client"}</dd></div>
        </dl>
        <button className="button button-dark" onClick={logout}>Se déconnecter</button>
      </div>
      <div className="account-activity">
        <AccountActivity />
        <Link className="button button-primary" to="/wishlist">Voir mes favoris</Link>
      </div>
    </section>
  );
}
