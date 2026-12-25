import React, { useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import "./auth.css";

export interface SetupAdminViewProps {
  onSuccess?: () => void;
  onSkipToLogin?: () => void;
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

export function SetupAdminView({ onSuccess, onSkipToLogin }: SetupAdminViewProps) {
  const { setupAdmin, bootstrapTokenRequired, isLoading, error, clearError } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [bootstrapToken, setBootstrapToken] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    if (!name.trim()) {
      setLocalError("Nama lengkap Superadmin wajib diisi.");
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

    if (bootstrapTokenRequired && !bootstrapToken.trim()) {
      setLocalError("Token bootstrap server wajib diisi.");
      return;
    }

    const success = await setupAdmin({
      name: name.trim(),
      email: email.trim(),
      password,
      bootstrapToken: bootstrapTokenRequired ? bootstrapToken.trim() : undefined,
    });

    if (success) {
      onSuccess?.();
    }
  };

  const displayError = localError || error;

  return (
    <div className="mftl-auth-shell">
      <div className="mftl-auth-card">
        <div className="mftl-auth-header">
          <span className="mftl-auth-eyebrow">Inisialisasi Sistem • Superadmin Pertama</span>
          <h1 className="mftl-auth-title">Penyiapan Superadmin</h1>
          <p className="mftl-auth-subtitle">
            Database belum memiliki akun administrator. Buat akun Superadmin pertama untuk membuka konsol kurasi, manajemen peran, dan konfigurasi sistem.
          </p>
        </div>

        <div className="mftl-auth-alert info" role="status" style={{ marginBottom: "20px" }}>
          <span aria-hidden="true" style={{ fontWeight: "bold" }}>★</span>
          <span>
            Akun ini akan langsung mendapatkan hak akses penuh (<strong>admin</strong>) dan otomatis masuk ke ruang kerja.
          </span>
        </div>

        {displayError && (
          <div className="mftl-auth-alert error" role="alert" style={{ marginBottom: "20px" }}>
            <span aria-hidden="true" style={{ fontWeight: "bold" }}>✕</span>
            <span>{displayError}</span>
          </div>
        )}

        <form className="mftl-auth-form" onSubmit={handleSubmit} noValidate>
          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-setup-name">
              Nama Lengkap Superadmin
            </label>
            <input
              id="mftl-setup-name"
              type="text"
              name="name"
              autoComplete="name"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="Contoh: Kepala Kurator MFTL"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (displayError) clearError();
              }}
            />
          </div>

          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-setup-email">
              Alamat Email Admin
            </label>
            <input
              id="mftl-setup-email"
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={isLoading}
              className="mftl-auth-input"
              placeholder="admin@domain.org"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (displayError) clearError();
              }}
            />
          </div>

          <div className="mftl-auth-field">
            <label className="mftl-auth-label" htmlFor="mftl-setup-password">
              Kata Sandi
            </label>
            <input
              id="mftl-setup-password"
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
            <label className="mftl-auth-label" htmlFor="mftl-setup-confirm-password">
              Konfirmasi Kata Sandi
            </label>
            <input
              id="mftl-setup-confirm-password"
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

          {bootstrapTokenRequired && (
            <div className="mftl-auth-field">
              <label className="mftl-auth-label" htmlFor="mftl-setup-bootstrap">
                Token Bootstrap Server
              </label>
              <input
                id="mftl-setup-bootstrap"
                type="password"
                name="bootstrapToken"
                autoComplete="off"
                required
                disabled={isLoading}
                className="mftl-auth-input"
                placeholder="Masukkan MFTL_BOOTSTRAP_TOKEN dari server"
                value={bootstrapToken}
                onChange={(e) => {
                  setBootstrapToken(e.target.value);
                  if (displayError) clearError();
                }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="mftl-auth-btn"
            aria-busy={isLoading}
          >
            {isLoading ? (
              <>
                <span className="mftl-spinner" aria-hidden="true" />
                <span>Menyiapkan Superadmin...</span>
              </>
            ) : (
              <span>Buat Superadmin &amp; Masuk</span>
            )}
          </button>
        </form>

        {onSkipToLogin && (
          <div className="mftl-auth-footer">
            <span>Menggunakan SSO Proxy atau akun tersedia? </span>
            <button
              type="button"
              className="mftl-auth-link crimson"
              style={{ fontWeight: 600 }}
              onClick={onSkipToLogin}
            >
              Ke Halaman Masuk
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
