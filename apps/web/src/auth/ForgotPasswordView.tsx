import React, { useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import "./auth.css";

export interface ForgotPasswordViewProps {
  onSuccess?: () => void;
  onNavigateLogin?: () => void;
}

export function ForgotPasswordView({
  onSuccess,
  onNavigateLogin,
}: ForgotPasswordViewProps) {
  const { requestPasswordReset, resetPassword, isLoading, error, clearError } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleStep1Submit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    setInfoMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setLocalError("Masukkan alamat email yang terdaftar.");
      return;
    }

    const res = await requestPasswordReset({ email: email.trim() });
    if (res.ok) {
      if (res.resetToken) {
        setResetToken(res.resetToken);
        setInfoMessage(
          res.message || "Token verifikasi telah dibuat. Silakan atur kata sandi baru Anda."
        );
      } else {
        setInfoMessage(
          res.message || "Tautan instruksi dan token telah dikirimkan ke email Anda."
        );
      }
      setStep(2);
    }
  };

  const handleStep2Submit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    if (!resetToken.trim()) {
      setLocalError("Token reset wajib diisi.");
      return;
    }

    if (newPassword.length < 8) {
      setLocalError("Kata sandi baru minimal 8 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setLocalError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    const success = await resetPassword({
      resetToken: resetToken.trim(),
      newPassword,
    });

    if (success) {
      setIsSuccess(true);
      onSuccess?.();
    }
  };

  const displayError = localError || error;

  return (
    <div className="mftl-auth-shell">
      <div className="mftl-auth-card">
        <div className="mftl-auth-header">
          <span className="mftl-auth-eyebrow">Pemulihan Kredensial</span>
          <h1 className="mftl-auth-title">
            {isSuccess
              ? "Sandi Berhasil Diubah"
              : step === 1
              ? "Lupa Kata Sandi"
              : "Atur Sandi Baru"}
          </h1>
          <p className="mftl-auth-subtitle">
            {isSuccess
              ? "Kata sandi akun Anda telah diperbarui. Silakan masuk kembali."
              : step === 1
              ? "Masukkan email Anda untuk menerima token pemulihan akun."
              : "Masukkan token yang Anda terima beserta kata sandi baru."}
          </p>
        </div>

        {displayError && (
          <div className="mftl-auth-alert error" role="alert" style={{ marginBottom: "20px" }}>
            <span aria-hidden="true" style={{ fontWeight: "bold" }}>✕</span>
            <span>{displayError}</span>
          </div>
        )}

        {infoMessage && !isSuccess && (
          <div className="mftl-auth-alert info" role="status" style={{ marginBottom: "20px" }}>
            <span aria-hidden="true" style={{ fontWeight: "bold" }}>ℹ</span>
            <span>{infoMessage}</span>
          </div>
        )}

        {isSuccess ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="mftl-auth-alert success" role="status">
              <span aria-hidden="true" style={{ fontWeight: "bold" }}>✓</span>
              <span>
                Kata sandi baru Anda telah aktif. Anda dapat langsung menggunakan kredensial baru.
              </span>
            </div>

            {onNavigateLogin && (
              <button
                type="button"
                className="mftl-auth-btn"
                onClick={onNavigateLogin}
              >
                Kembali ke Halaman Masuk
              </button>
            )}
          </div>
        ) : step === 1 ? (
          <form className="mftl-auth-form" onSubmit={handleStep1Submit} noValidate>
            <div className="mftl-auth-field">
              <label className="mftl-auth-label" htmlFor="mftl-forgot-email">
                Alamat Email Terdaftar
              </label>
              <input
                id="mftl-forgot-email"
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

            <button
              type="submit"
              disabled={isLoading}
              className="mftl-auth-btn"
              aria-busy={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="mftl-spinner" aria-hidden="true" />
                  <span>Mengirimkan Permintaan...</span>
                </>
              ) : (
                <span>Minta Token Reset</span>
              )}
            </button>

            <div style={{ textAlign: "center", marginTop: "8px" }}>
              <button
                type="button"
                className="mftl-auth-link"
                style={{ fontSize: "11px", color: "#8c9191" }}
                onClick={() => {
                  clearError();
                  setLocalError(null);
                  setStep(2);
                }}
              >
                Sudah memiliki token reset? Masukkan token di sini
              </button>
            </div>
          </form>
        ) : (
          <form className="mftl-auth-form" onSubmit={handleStep2Submit} noValidate>
            <div className="mftl-auth-field">
              <label className="mftl-auth-label" htmlFor="mftl-reset-token">
                Token Verifikasi Reset
              </label>
              <input
                id="mftl-reset-token"
                type="text"
                name="resetToken"
                required
                disabled={isLoading}
                className="mftl-auth-input"
                placeholder="cth: rst_9f82d1c4a0..."
                value={resetToken}
                onChange={(e) => {
                  setResetToken(e.target.value);
                  if (displayError) clearError();
                }}
              />
            </div>

            <div className="mftl-auth-field">
              <label className="mftl-auth-label" htmlFor="mftl-reset-newpass">
                Kata Sandi Baru
              </label>
              <input
                id="mftl-reset-newpass"
                type="password"
                name="new-password"
                autoComplete="new-password"
                required
                disabled={isLoading}
                className="mftl-auth-input"
                placeholder="Minimal 8 karakter"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (displayError) clearError();
                }}
              />
            </div>

            <div className="mftl-auth-field">
              <label className="mftl-auth-label" htmlFor="mftl-reset-confirmpass">
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                id="mftl-reset-confirmpass"
                type="password"
                name="confirm-password"
                autoComplete="new-password"
                required
                disabled={isLoading}
                className="mftl-auth-input"
                placeholder="Ulangi kata sandi baru"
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
                  <span>Menyimpan Sandi Baru...</span>
                </>
              ) : (
                <span>Simpan Kata Sandi Baru</span>
              )}
            </button>

            <div style={{ textAlign: "center", marginTop: "8px" }}>
              <button
                type="button"
                className="mftl-auth-link"
                style={{ fontSize: "11px", color: "#8c9191" }}
                onClick={() => {
                  clearError();
                  setLocalError(null);
                  setStep(1);
                }}
              >
                Kembali minta token reset baru
              </button>
            </div>
          </form>
        )}

        <div className="mftl-auth-footer">
          {onNavigateLogin && (
            <button
              type="button"
              className="mftl-auth-link"
              onClick={onNavigateLogin}
            >
              ← Kembali ke Halaman Masuk
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
