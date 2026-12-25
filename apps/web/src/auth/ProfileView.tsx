import React, { useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import "./auth.css";

export interface ProfileViewProps {
  onLogout?: () => void;
}

export function ProfileView({ onLogout }: ProfileViewProps) {
  const { user, token, updateProfile, changePassword, logout, isLoading, error, clearError } =
    useAuth();

  // Profile Edit State
  const [name, setName] = useState(user?.subject || "");
  React.useEffect(() => {
    if (user?.subject) {
      setName(user.subject);
    }
  }, [user?.subject]);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const getInitials = (title?: string, email?: string) => {
    if (title && title.trim()) {
      const parts = title.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return title.slice(0, 2).toUpperCase();
    }
    if (email) {
      return email.slice(0, 2).toUpperCase();
    }
    return "US";
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setProfileError(null);
    setProfileSuccess(null);

    if (!name.trim()) {
      setProfileError("Nama tampilan tidak boleh kosong.");
      return;
    }

    setIsUpdatingProfile(true);
    const success = await updateProfile({ name: name.trim() });
    setIsUpdatingProfile(false);

    if (success) {
      setProfileSuccess("Profil berhasil diperbarui.");
    } else {
      setProfileError(error || "Gagal memperbarui profil.");
    }
  };

  const handleChangePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError("Kata sandi saat ini wajib diisi.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Kata sandi baru minimal 8 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setIsChangingPassword(true);
    const success = await changePassword({
      currentPassword,
      newPassword,
    });
    setIsChangingPassword(false);

    if (success) {
      setPasswordSuccess("Kata sandi berhasil diperbarui.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      setPasswordError(error || "Gagal memperbarui kata sandi.");
    }
  };

  const handleSignOut = async () => {
    await logout();
    onLogout?.();
  };

  if (isLoading && !user) {
    return (
      <div className="mftl-auth-shell">
        <div className="mftl-auth-card" style={{ textAlign: "center" }} role="status">
          <p className="mftl-auth-subtitle">Memuat profil pengguna...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mftl-auth-shell">
        <div className="mftl-auth-card" style={{ textAlign: "center" }}>
          <p className="mftl-auth-subtitle">Tidak ada sesi pengguna aktif.</p>
        </div>
      </div>
    );
  }

  const roleClass =
    user.role === "admin"
      ? "admin"
      : user.role === "reviewer"
      ? "reviewer"
      : "editor";

  return (
    <div className="mftl-auth-shell" style={{ justifyContent: "flex-start" }}>
      <div className="mftl-profile-shell">
        {/* User Hero Banner */}
        <section className="mftl-profile-hero" aria-label="Ringkasan Profil Pengguna">
          <div className="mftl-profile-hero-left">
            <div className="mftl-profile-avatar" aria-hidden="true">
              {getInitials(user.subject, user.email)}
            </div>
            <div className="mftl-profile-details">
              <h2>{user.subject || "Pengguna Riset"}</h2>
              <div className="mftl-profile-meta">
                <span className="mftl-profile-email">{user.email}</span>
                <span className={`mftl-role-badge ${roleClass}`}>{user.role}</span>
              </div>
            </div>
          </div>

          <div>
            <button
              type="button"
              className="mftl-auth-btn secondary"
              style={{ width: "auto" }}
              onClick={handleSignOut}
              disabled={isLoading}
            >
              Keluar Sesi
            </button>
          </div>
        </section>

        {/* Profile Management Grid */}
        <div className="mftl-profile-grid">
          {/* Edit Profile Card */}
          <div className="mftl-profile-card">
            <h3 className="mftl-profile-card-title">Informasi Akun</h3>

            {profileError && (
              <div className="mftl-auth-alert error" role="alert">
                <span aria-hidden="true">✕</span>
                <span>{profileError}</span>
              </div>
            )}

            {profileSuccess && (
              <div className="mftl-auth-alert success" role="status">
                <span aria-hidden="true">✓</span>
                <span>{profileSuccess}</span>
              </div>
            )}

            <form className="mftl-auth-form" onSubmit={handleProfileSubmit}>
              <div className="mftl-auth-field">
                <label className="mftl-auth-label" htmlFor="mftl-profile-name">
                  Nama Lengkap / Tampilan
                </label>
                <input
                  id="mftl-profile-name"
                  type="text"
                  required
                  disabled={isUpdatingProfile || isLoading}
                  className="mftl-auth-input"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (profileError) setProfileError(null);
                    if (profileSuccess) setProfileSuccess(null);
                  }}
                />
              </div>

              <div className="mftl-auth-field">
                <label className="mftl-auth-label" htmlFor="mftl-profile-email-readonly">
                  Alamat Email (Terkunci)
                </label>
                <input
                  id="mftl-profile-email-readonly"
                  type="email"
                  disabled
                  readOnly
                  className="mftl-auth-input"
                  value={user.email}
                />
              </div>

              <div className="mftl-auth-field">
                <label className="mftl-auth-label" htmlFor="mftl-profile-id-readonly">
                  ID Pengguna
                </label>
                <input
                  id="mftl-profile-id-readonly"
                  type="text"
                  disabled
                  readOnly
                  style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: "11px" }}
                  className="mftl-auth-input"
                  value={user.id}
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingProfile || isLoading}
                className="mftl-auth-btn"
                aria-busy={isUpdatingProfile}
              >
                {isUpdatingProfile ? (
                  <>
                    <span className="mftl-spinner" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Perbarui Nama</span>
                )}
              </button>
            </form>
          </div>

          {/* Change Password Card */}
          <div className="mftl-profile-card">
            <h3 className="mftl-profile-card-title">Keamanan & Sandi</h3>

            {passwordError && (
              <div className="mftl-auth-alert error" role="alert">
                <span aria-hidden="true">✕</span>
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div className="mftl-auth-alert success" role="status">
                <span aria-hidden="true">✓</span>
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form className="mftl-auth-form" onSubmit={handleChangePasswordSubmit}>
              <div className="mftl-auth-field">
                <label className="mftl-auth-label" htmlFor="mftl-chg-current">
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="mftl-chg-current"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={isChangingPassword || isLoading}
                  className="mftl-auth-input"
                  placeholder="••••••••••••"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                />
              </div>

              <div className="mftl-auth-field">
                <label className="mftl-auth-label" htmlFor="mftl-chg-new">
                  Kata Sandi Baru
                </label>
                <input
                  id="mftl-chg-new"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={isChangingPassword || isLoading}
                  className="mftl-auth-input"
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                />
              </div>

              <div className="mftl-auth-field">
                <label className="mftl-auth-label" htmlFor="mftl-chg-confirm">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  id="mftl-chg-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={isChangingPassword || isLoading}
                  className="mftl-auth-input"
                  placeholder="Ulangi kata sandi baru"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={isChangingPassword || isLoading}
                className="mftl-auth-btn"
                aria-busy={isChangingPassword}
              >
                {isChangingPassword ? (
                  <>
                    <span className="mftl-spinner" aria-hidden="true" />
                    <span>Mengubah Sandi...</span>
                  </>
                ) : (
                  <span>Ganti Kata Sandi</span>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Active Session & Security Metadata */}
        <section className="mftl-profile-card" aria-label="Status Sesi & Keamanan">
          <h3 className="mftl-profile-card-title">Status Sesi & Hak Akses</h3>
          <div className="mftl-session-list">
            <div className="mftl-session-item">
              <span className="mftl-session-item-label">STATUS TOKEN</span>
              <span className="mftl-session-item-val" style={{ color: "#79dcb0" }}>
                {token ? "AKTIF / TEROTENTIKASI" : "TIDAK AKTIF"}
              </span>
            </div>

            <div className="mftl-session-item">
              <span className="mftl-session-item-label">TANGGAL BERGABUNG</span>
              <span className="mftl-session-item-val">
                {user.createdAt ? new Date(user.createdAt).toLocaleDateString("id-ID", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                }) : "Aktif"}
              </span>
            </div>

            <div className="mftl-session-item">
              <span className="mftl-session-item-label">PERAN OTORITAS KORPUS</span>
              <span className="mftl-session-item-val">
                {user.role === "admin"
                  ? "Akses Penuh Kurasi, Ekspor & Onboarding"
                  : user.role === "reviewer"
                  ? "Tinjauan Kritis & Persetujuan Draft"
                  : "Pengajuan Bukti & Usulan Draft"}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
