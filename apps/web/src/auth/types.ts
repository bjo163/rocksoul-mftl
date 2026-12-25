export type UserRole = "admin" | "reviewer" | "editor";

export interface User {
  id: string;
  email: string;
  subject: string;
  role: UserRole;
  createdAt?: string;
}

export interface AuthResponse {
  ok: boolean;
  user?: User;
  token?: string;
  expiresAt?: string;
  error?: string;
  message?: string;
  resetToken?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  resetToken: string;
  newPassword: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ProfileUpdatePayload {
  name: string;
}

export interface SetupStatusResponse {
  ok: boolean;
  setupRequired: boolean;
  bootstrapTokenRequired: boolean;
  error?: string;
}

export interface SetupAdminPayload {
  name: string;
  email: string;
  password: string;
  bootstrapToken?: string;
}

