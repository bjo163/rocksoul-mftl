import type {
  AuthResponse,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  LoginPayload,
  ProfileUpdatePayload,
  RegisterPayload,
  ResetPasswordPayload,
  SetupAdminPayload,
  SetupStatusResponse,
} from "./types";

export const AUTH_TOKEN_KEY = "mftl_auth_token";

const API_BASE = (
  (typeof import.meta !== "undefined" &&
    (import.meta.env?.VITE_AUTH_API_BASE ||
      import.meta.env?.VITE_ADMIN_API_BASE ||
      import.meta.env?.VITE_API_BASE)) ||
  "http://127.0.0.1:8787"
).replace(/\/$/, "");

export class AuthApiError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400,
    public readonly code: string = "AUTH_ERROR",
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Storage access might be restricted in some sandboxed contexts
  }
}

export function clearStoredToken(): void {
  setStoredToken(null);
}

async function requestAuth<T extends AuthResponse>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = `${API_BASE}${path}`;

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    const contentType = response.headers.get("content-type") || "";
    let data: AuthResponse;

    if (contentType.includes("application/json")) {
      data = (await response.json()) as AuthResponse;
    } else {
      const text = await response.text();
      data = {
        ok: response.ok,
        error: response.ok ? undefined : text || `HTTP ${response.status}`,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        error: data.error || data.message || `Request failed with status ${response.status}`,
        message: data.message,
      } as T;
    }

    return {
      ...data,
      ok: data.ok ?? true,
    } as T;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Network error";
    return {
      ok: false,
      error: message,
    } as T;
  }
}

export const authClient = {
  getStoredToken,
  setStoredToken,
  clearStoredToken,

  async setupStatus(): Promise<SetupStatusResponse> {
    try {
      const response = await fetch(`${API_BASE}/api/auth/setup-status`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();
      if (!response.ok) {
        return { ok: false, setupRequired: false, bootstrapTokenRequired: false, error: data.error || data.message };
      }
      return {
        ok: true,
        setupRequired: Boolean(data.setupRequired),
        bootstrapTokenRequired: Boolean(data.bootstrapTokenRequired),
      };
    } catch {
      return { ok: false, setupRequired: false, bootstrapTokenRequired: false };
    }
  },

  async setupAdmin(payload: SetupAdminPayload): Promise<AuthResponse> {
    const res = await requestAuth<AuthResponse>("/api/auth/setup-admin", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (res.ok && res.token) {
      setStoredToken(res.token);
    }

    return res;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await requestAuth<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (res.ok && res.token) {
      setStoredToken(res.token);
    }

    return res;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await requestAuth<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (res.ok && res.token) {
      setStoredToken(res.token);
    }

    return res;
  },

  async forgotPassword(payload: ForgotPasswordPayload): Promise<AuthResponse> {
    return requestAuth<AuthResponse>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<AuthResponse> {
    return requestAuth<AuthResponse>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getProfile(): Promise<AuthResponse> {
    return requestAuth<AuthResponse>("/api/auth/profile", {
      method: "GET",
    });
  },

  async updateProfile(payload: ProfileUpdatePayload): Promise<AuthResponse> {
    return requestAuth<AuthResponse>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async changePassword(payload: ChangePasswordPayload): Promise<AuthResponse> {
    return requestAuth<AuthResponse>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<AuthResponse> {
    try {
      const res = await requestAuth<AuthResponse>("/api/auth/logout", {
        method: "POST",
      });
      return res;
    } catch {
      return { ok: true };
    } finally {
      clearStoredToken();
    }
  },
};
