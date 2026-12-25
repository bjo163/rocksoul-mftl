import React, { useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import "./auth.css";

export interface LoginViewProps {
  onSuccess?: () => void;
  onNavigateRegister?: () => void;
  onNavigateForgotPassword?: () => void;
}

export function LoginView({
  onSuccess,
  onNavigateRegister,
  onNavigateForgotPassword,
}: LoginViewProps) {
  const { login, isLoading, error, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    if (!email.trim() || !password) {
      setLocalError("Email dan kata sandi wajib diisi.");
      return;
    }

    const success = await login({ email: email.trim(), password });
    if (success) {
      onSuccess?.();
    }
  };

  const displayError = localError || error;

  return (
    <div className="mftl-auth-shell">
      <div className="mftl-auth-card">
        <div className="mftl-auth-header">
          <span className="mftl-auth-eyebrow">Autentikasi Pengguna</span>
          <h1 className="mftl-auth-title">Masuk ke Portal MFTL</h1>
          <p className="mftl-auth-subtitle">
            Akses korpus riset, tinjauan klaim, dan dashboard kurasi korpus.
          </p>
        </div>

        {displayError && (
          <div className="mftl-auth-alert error" role="alert" style={{ marginBottom: "20px" }}>
            <span aria-hidden="true" style={{ fontWeight: "bold" }}>✕</span>
            <span>{displayError}</span>
          </div>
        )}

        <form className="mftl-auth-form" onSubmit={handleSubmit} noValidate>
          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-login-email">
              Alamat Email
            </label>
            <input
              id="mftl-login-email"
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="nama@domain.org"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (displayError) clearError();
              }}
            />
          </div>

          <div className="mftl-auth-field">
            <div className="mftl-auth-label">
              <label htmlFor="mftl-login-password">Kata Sandi</label>
              {onNavigateForgotPassword && (
                <button
                  type="button"
                  className="mftl-auth-link crimson"
                  onClick={onNavigateForgotPassword}
                >
                  Lupa kata sandi?
                </button>
              )}
            </div>
            <input
              id="mftl-login-password"
              type="password"
              name="password"
              autoComplete="current-password"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (displayError) clearError();
              }}
            />
          </div>

          <div className="mftl-auth-checkbox-row">
            <label className="mftl-auth-checkbox-label">
              <input
                type="checkbox"
                name="remember"
                checked={rememberMe}
                disabled={isLoading}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Ingat saya di perangkat ini</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="mftl-auth-btn"
            aria-busy={isLoading}
          >
            {isLoading ? (
              <>
                <span className="mftl-spinner" aria-hidden="true" />
                <span>Memproses...</span>
              </>
            ) : (
              <span>Masuk Sekarang</span>
            )}
          </button>
        </form>

        <div className="mftl-auth-footer">
          <span>Belum punya akun? </span>
          {onNavigateRegister ? (
            <button
              type="button"
              className="mftl-auth-link crimson"
              style={{ fontWeight: 600 }}
              onClick={onNavigateRegister}
            >
              Daftar
            </button>
          ) : (
            <span style={{ color: "#a5a9a9" }}>Hubungi administrator</span>
          )}
        </div>
      </div>
    </div>
  );
}
