import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authClient, getStoredToken } from "./authClient";
import type {
  ChangePasswordPayload,
  ForgotPasswordPayload,
  LoginPayload,
  ProfileUpdatePayload,
  RegisterPayload,
  ResetPasswordPayload,
  SetupAdminPayload,
  User,
} from "./types";

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  setupRequired: boolean;
  bootstrapTokenRequired: boolean;
  setupChecking: boolean;
  refreshSetupStatus: () => Promise<void>;
  setupAdmin: (payload: SetupAdminPayload) => Promise<boolean>;
  login: (payload: LoginPayload) => Promise<boolean>;
  register: (payload: RegisterPayload) => Promise<boolean>;
  logout: () => Promise<void>;
  requestPasswordReset: (
    payload: ForgotPasswordPayload
  ) => Promise<{ ok: boolean; resetToken?: string; message?: string }>;
  resetPassword: (payload: ResetPasswordPayload) => Promise<boolean>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<boolean>;
  changePassword: (payload: ChangePasswordPayload) => Promise<boolean>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [setupRequired, setSetupRequired] = useState<boolean>(false);
  const [bootstrapTokenRequired, setBootstrapTokenRequired] = useState<boolean>(false);
  const [setupChecking, setSetupChecking] = useState<boolean>(true);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const refreshSetupStatus = useCallback(async () => {
    setSetupChecking(true);
    try {
      const status = await authClient.setupStatus();
      if (status.ok) {
        setSetupRequired(status.setupRequired);
        setBootstrapTokenRequired(status.bootstrapTokenRequired);
      }
    } finally {
      setSetupChecking(false);
    }
  }, []);

  // Check setup status & restore session on initial mount
  useEffect(() => {
    let mounted = true;
    const initialToken = getStoredToken();

    async function init() {
      try {
        const status = await authClient.setupStatus();
        if (mounted && status.ok) {
          setSetupRequired(status.setupRequired);
          setBootstrapTokenRequired(status.bootstrapTokenRequired);
        }
      } finally {
        if (mounted) setSetupChecking(false);
      }

      if (!initialToken) {
        if (mounted) setIsLoading(false);
        return;
      }

      try {
        const response = await authClient.getProfile();
        if (!mounted) return;

        if (response.ok && response.user) {
          setUser(response.user);
          setToken(initialToken);
        } else {
          authClient.clearStoredToken();
          setUser(null);
          setToken(null);
        }
      } catch {
        if (mounted) {
          authClient.clearStoredToken();
          setUser(null);
          setToken(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    void init();

    return () => {
      mounted = false;
    };
  }, []);

  const setupAdmin = useCallback(async (payload: SetupAdminPayload): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await authClient.setupAdmin(payload);
      if (response.ok && response.user) {
        setUser(response.user);
        setToken(response.token ?? getStoredToken());
        setSetupRequired(false);
        setIsLoading(false);
        return true;
      }
      setError(response.error || response.message || "Gagal menyiapkan superadmin.");
      setIsLoading(false);
      return false;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat penyiapan superadmin.";
      setError(msg);
      setIsLoading(false);
      return false;
    }
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await authClient.login(payload);
      if (response.ok && response.user) {
        setUser(response.user);
        setToken(response.token ?? getStoredToken());
        setIsLoading(false);
        return true;
      }
      setError(response.error || response.message || "Gagal masuk. Periksa email dan kata sandi Anda.");
      setIsLoading(false);
      return false;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat masuk.";
      setError(msg);
      setIsLoading(false);
      return false;
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await authClient.register(payload);
      if (response.ok && response.user) {
        setUser(response.user);
        setToken(response.token ?? getStoredToken());
        if (response.user.role === "admin") {
          setSetupRequired(false);
        }
        setIsLoading(false);
        return true;
      }
      setError(response.error || response.message || "Gagal mendaftar akun baru.");
      setIsLoading(false);
      return false;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat pendaftaran.";
      setError(msg);
      setIsLoading(false);
      return false;
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      await authClient.logout();
    } finally {
      setUser(null);
      setToken(null);
      setError(null);
      setIsLoading(false);
    }
  }, []);

  const requestPasswordReset = useCallback(
    async (
      payload: ForgotPasswordPayload
    ): Promise<{ ok: boolean; resetToken?: string; message?: string }> => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await authClient.forgotPassword(payload);
        setIsLoading(false);
        if (response.ok) {
          return {
            ok: true,
            resetToken: response.resetToken,
            message: response.message,
          };
        }
        const errorMsg = response.error || response.message || "Permintaan reset sandi gagal.";
        setError(errorMsg);
        return { ok: false, message: errorMsg };
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : "Terjadi kesalahan.";
        setError(errorMsg);
        setIsLoading(false);
        return { ok: false, message: errorMsg };
      }
    },
    []
  );

  const resetPassword = useCallback(
    async (payload: ResetPasswordPayload): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await authClient.resetPassword(payload);
        setIsLoading(false);
        if (response.ok) {
          return true;
        }
        setError(response.error || response.message || "Gagal mengatur ulang kata sandi.");
        return false;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Terjadi kesalahan.";
        setError(msg);
        setIsLoading(false);
        return false;
      }
    },
    []
  );

  const updateProfile = useCallback(
    async (payload: ProfileUpdatePayload): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await authClient.updateProfile(payload);
        if (response.ok && response.user) {
          setUser(response.user);
          setIsLoading(false);
          return true;
        }
        setError(response.error || response.message || "Gagal memperbarui profil.");
        setIsLoading(false);
        return false;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Terjadi kesalahan pembaruan profil.";
        setError(msg);
        setIsLoading(false);
        return false;
      }
    },
    []
  );

  const changePassword = useCallback(
    async (payload: ChangePasswordPayload): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await authClient.changePassword(payload);
        setIsLoading(false);
        if (response.ok) {
          return true;
        }
        setError(response.error || response.message || "Gagal mengganti kata sandi.");
        return false;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Terjadi kesalahan ganti sandi.";
        setError(msg);
        setIsLoading(false);
        return false;
      }
    },
    []
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      token,
      isLoading,
      error,
      setupRequired,
      bootstrapTokenRequired,
      setupChecking,
      refreshSetupStatus,
      setupAdmin,
      login,
      register,
      logout,
      requestPasswordReset,
      resetPassword,
      updateProfile,
      changePassword,
      clearError,
    }),
    [
      user,
      token,
      isLoading,
      error,
      setupRequired,
      bootstrapTokenRequired,
      setupChecking,
      refreshSetupStatus,
      setupAdmin,
      login,
      register,
      logout,
      requestPasswordReset,
      resetPassword,
      updateProfile,
      changePassword,
      clearError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
