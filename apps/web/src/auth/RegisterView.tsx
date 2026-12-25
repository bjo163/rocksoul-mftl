import React, { useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import "./auth.css";

export interface RegisterViewProps {
  onSuccess?: () => void;
  onNavigateLogin?: () => void;
}

type StrengthTier = "weak" | "fair" | "good" | "strong";

function evaluatePasswordStrength(password: string): {
  tier: StrengthTier;
  label: string;
  score: number;
} {
  if (!password) {
    return { tier: "weak", label: "Belum diisi", score: 0 };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 6) {
    return { tier: "weak", label: "Terlalu pendek", score: 1 };
  }

  switch (score) {
    case 1:
      return { tier: "weak", label: "Lemah", score: 1 };
    case 2:
      return { tier: "fair", label: "Cukup", score: 2 };
    case 3:
      return { tier: "good", label: "Kuat", score: 3 };
    case 4:
    default:
      return { tier: "strong", label: "Sangat Kuat", score: 4 };
  }
}

export function RegisterView({ onSuccess, onNavigateLogin }: RegisterViewProps) {
  const { register, isLoading, error, clearError } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    setSuccessMessage(null);

    if (!name.trim()) {
      setLocalError("Nama lengkap wajib diisi.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setLocalError("Alamat email valid wajib diisi.");
      return;
    }

    if (password.length < 8) {
      setLocalError("Kata sandi minimal 8 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setLocalError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    const success = await register({
      name: name.trim(),
      email: email.trim(),
      password,
    });

    if (success) {
      setSuccessMessage("Pendaftaran berhasil! Akun Anda telah siap.");
      onSuccess?.();
    }
  };

  const displayError = localError || error;

  return (
    <div className="mftl-auth-shell">
      <div className="mftl-auth-card">
        <div className="mftl-auth-header">
          <span className="mftl-auth-eyebrow">Pendaftaran Peneliti & Kontributor</span>
          <h1 className="mftl-auth-title">Buat Akun Baru</h1>
          <p className="mftl-auth-subtitle">
            Bergabunglah dalam telaah kritis, verifikasi klaim, dan lineage narasi.
          </p>
        </div>

        {displayError && (
          <div className="mftl-auth-alert error" role="alert" style={{ marginBottom: "20px" }}>
            <span aria-hidden="true" style={{ fontWeight: "bold" }}>✕</span>
            <span>{displayError}</span>
          </div>
        )}

        {successMessage && (
          <div className="mftl-auth-alert success" role="status" style={{ marginBottom: "20px" }}>
            <span aria-hidden="true" style={{ fontWeight: "bold" }}>✓</span>
            <span>{successMessage}</span>
          </div>
        )}

        <form className="mftl-auth-form" onSubmit={handleSubmit} noValidate>
          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-register-name">
              Nama Lengkap
            </label>
            <input
              id="mftl-register-name"
              type="text"
              name="name"
              autoComplete="name"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="Dr. Helena Vance / John Doe"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (displayError) clearError();
              }}
            />
          </div>

          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-register-email">
              Alamat Email
            </label>
            <input
              id="mftl-register-email"
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="peneliti@institusi.ac.id"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (displayError) clearError();
              }}
            />
          </div>

          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-register-password">
              Kata Sandi
            </label>
            <input
              id="mftl-register-password"
              type="password"
              name="new-password"
              autoComplete="new-password"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="Minimal 8 karakter unik"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (displayError) clearError();
              }}
            />
            {password.length > 0 && (
              <div className="mftl-pwd-meter" aria-live="polite">
                <div className="mftl-pwd-meter-bars">
                  <div className={`mftl-pwd-meter-segment ${strength.score >= 1 ? strength.tier : ""}`} />
                  <div className={`mftl-pwd-meter-segment ${strength.score >= 2 ? strength.tier : ""}`} />
                  <div className={`mftl-pwd-meter-segment ${strength.score >= 3 ? strength.tier : ""}`} />
                  <div className={`mftl-pwd-meter-segment ${strength.score >= 4 ? strength.tier : ""}`} />
                </div>
                <div className="mftl-pwd-meter-label">
                  <span>Kekuatan sandi:</span>
                  <span style={{ fontWeight: 600 }}>{strength.label}</span>
                </div>
              </div>
            )}
          </div>

          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-register-confirm">
              Konfirmasi Kata Sandi
            </label>
            <input
              id="mftl-register-confirm"
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="Ulangi kata sandi"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (displayError) clearError();
              }}
            />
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
                <span>Mendaftarkan...</span>
              </>
            ) : (
              <span>Daftar Akun</span>
            )}
          </button>
        </form>

        <div className="mftl-auth-footer">
          <span>Sudah punya akun? </span>
          {onNavigateLogin ? (
            <button
              type="button"
              className="mftl-auth-link crimson"
              style={{ fontWeight: 600 }}
              onClick={onNavigateLogin}
            >
              Masuk
            </button>
          ) : (
            <span style={{ color: "#a5a9a9" }}>Gunakan kredensial Anda</span>
          )}
        </div>
      </div>
    </div>
  );
}
