import { getStoredToken } from "../auth/authClient";

export interface AdminSession {
  subject: string;
  email: string;
  groups: string[];
  roles: Array<"editor" | "reviewer" | "admin">;
}

export interface AdminObject {
  kind: string;
  objectId: string;
  sourcePath: string;
  sha256: string;
  payload: Record<string, unknown>;
}

export interface AdminDraft {
  id: string;
  objectKey: string;
  kind: string;
  objectId: string;
  operation: "create" | "update" | "archive";
  status: "draft" | "in_review" | "approved" | "exported" | "rejected" | "cancelled";
  baseHash: string | null;
  payload: Record<string, unknown>;
  version: number;
  createdBy: string;
  updatedBy: string;
  reviewBy: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditEvent {
  id: string;
  actor: string;
  action: string;
  objectKey: string | null;
  draftId: string | null;
  detail: Record<string, unknown>;
  occurredAt: string;
}

export interface AdminExport {
  format: string;
  generatedAt: string;
  generatedBy: string;
  files: Array<{
    kind: string;
    objectId: string;
    path: string;
    payload: Record<string, unknown>;
    baseHash: string | null;
    operation: "create" | "update";
  }>;
  archiveProposals: Array<{ kind: string; objectId: string; sourcePath: string; note: string | null; draftId: string }>;
}

export type AdminFieldType = "string" | "text" | "integer" | "float" | "boolean" | "datetime" | "json" | "selection" | "m2o";
export type AdminAccessBit = "create" | "read" | "write" | "unlink";

export interface AdminFieldMeta {
  type: AdminFieldType;
  prop: string;
  required: boolean;
  readonly: boolean;
  unique: boolean;
  default?: unknown;
  options?: string[];
  ref?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  pattern?: string;
}

export interface AdminModelMeta {
  name: string;
  label: string;
  description: string | null;
  readOnly: boolean;
  optimisticLock: boolean;
  fields: Record<string, AdminFieldMeta>;
  access: Partial<Record<"editor" | "reviewer" | "admin", AdminAccessBit[]>>;
  canRead?: boolean;
}

export interface AdminModelRecordPage {
  data: Array<Record<string, unknown>>;
  total: number;
  limit: number;
  offset: number;
}

export interface UiTranslationExport {
  format: string;
  generatedAt: string;
  generatedBy: string;
  entries: Array<{ key: string; locale: string; value: string }>;
}

export interface MftlConfigFile {
  schemaVersion?: string;
  system: {
    name?: string;
    appName?: string;
    environment: "development" | "staging" | "production" | string;
    domain: string;
    maintenanceMode: boolean;
  };
  security: {
    allowSelfRegistration: boolean;
    defaultUserRole: "admin" | "reviewer" | "editor" | string;
    passwordMinLength: number;
    sessionTtlHours: number;
    tokenHeader?: string;
  };
  localization: {
    defaultLocale: "id" | "en" | string;
    supportedLocales: string[];
    fallbackLocale?: string;
  };
  branding: {
    appName?: string;
    applicationTitle?: string;
    tagline: string;
    theme?: "auto" | "dark" | "light" | string;
    themeMode?: "auto" | "dark" | "light" | string;
    primaryColor?: string;
    accentColor?: string;
  };
  api: {
    maxBodyBytes?: number;
    maxBodySize?: string;
    corsOrigins?: string[];
    corsAllowedOrigins?: string[];
    rateLimitPerMinute: number;
  };
}

const API_BASE = (import.meta.env.VITE_ADMIN_API_BASE || "http://127.0.0.1:8787").replace(/\/$/, "");

export class AdminApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

async function requestRaw<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token && !headers["authorization"] && !headers["Authorization"]) {
    headers["authorization"] = `Bearer ${token}`;
  }
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("json")) throw new AdminApiError("Admin API did not return JSON.", response.status, "invalid_response");
  const payload = await response.json();
  if (!response.ok) {
    throw new AdminApiError(payload.message || payload.error || `HTTP ${response.status}`, response.status, payload.error || "request_failed", payload.details);
  }
  return payload as T;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const payload = await requestRaw<{ data: T }>(path, init);
  return payload.data;
}

export const adminApi = {
  session: () => request<AdminSession>("/api/admin/session"),
  onboardingStatus: () => request<{ setupRequired: boolean }>("/api/admin/onboarding/status"),
  completeOnboarding: (bootstrapToken: string) =>
    request<AdminSession>("/api/admin/onboarding/complete", { method: "POST", body: JSON.stringify({ bootstrapToken }) }),
  objects: (params: { kind?: string; search?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.kind) query.set("kind", params.kind);
    if (params.search) query.set("search", params.search);
    const queryString = query.toString();
    return request<AdminObject[]>(`/api/admin/objects${queryString ? `?${queryString}` : ""}`);
  },
  drafts: () => request<AdminDraft[]>("/api/admin/drafts"),
  audit: () => request<AdminAuditEvent[]>("/api/admin/audit?limit=30"),
  createDraft: (body: { kind: string; objectId: string; operation: string; baseHash?: string | null; payload: Record<string, unknown> }) =>
    request<AdminDraft>("/api/admin/drafts", { method: "POST", body: JSON.stringify(body) }),
  updateDraft: (id: string, expectedVersion: number, payload: Record<string, unknown>) =>
    request<AdminDraft>(`/api/admin/drafts/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ expectedVersion, payload }) }),
  submitDraft: (id: string) => request<AdminDraft>(`/api/admin/drafts/${encodeURIComponent(id)}/submit`, { method: "POST", body: "{}" }),
  reviewDraft: (id: string, decision: "approved" | "rejected", note: string) =>
    request<AdminDraft>(`/api/admin/drafts/${encodeURIComponent(id)}/review`, { method: "POST", body: JSON.stringify({ decision, note }) }),
  cancelDraft: (id: string) => request<AdminDraft>(`/api/admin/drafts/${encodeURIComponent(id)}`, { method: "DELETE" }),
  exportApproved: () => request<AdminExport>("/api/admin/export", { method: "POST", body: "{}" }),
  models: () => request<AdminModelMeta[]>("/api/admin/models"),
  modelRecords: (model: string, params: { q?: string; sort?: string; limit?: number; offset?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.sort) query.set("sort", params.sort);
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.offset !== undefined) query.set("offset", String(params.offset));
    const queryString = query.toString();
    return requestRaw<AdminModelRecordPage>(`/api/admin/models/${encodeURIComponent(model)}/records${queryString ? `?${queryString}` : ""}`);
  },
  createModelRecord: (model: string, body: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/admin/models/${encodeURIComponent(model)}/records`, { method: "POST", body: JSON.stringify(body) }),
  updateModelRecord: (model: string, id: string, body: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/api/admin/models/${encodeURIComponent(model)}/records/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteModelRecord: (model: string, id: string) =>
    request<{ id: string; unlinked: boolean }>(`/api/admin/models/${encodeURIComponent(model)}/records/${encodeURIComponent(id)}`, { method: "DELETE" }),
  exportTranslations: () => request<UiTranslationExport>("/api/admin/ui-translations/export", { method: "POST", body: "{}" }),
  getConfigFile: async (): Promise<MftlConfigFile> => {
    const raw = await requestRaw<{ ok?: boolean; data?: MftlConfigFile; config?: MftlConfigFile }>("/api/admin/settings/config-file");
    return (raw.data ?? raw.config) as MftlConfigFile;
  },
  saveConfigFile: async (config: MftlConfigFile | Record<string, unknown>): Promise<MftlConfigFile> => {
    const raw = await requestRaw<{ ok?: boolean; data?: MftlConfigFile; config?: MftlConfigFile }>(
      "/api/admin/settings/config-file",
      { method: "PUT", body: JSON.stringify({ config }) }
    );
    return (raw.data ?? raw.config) as MftlConfigFile;
  },
  resetConfigFile: async (): Promise<MftlConfigFile> => {
    const raw = await requestRaw<{ ok?: boolean; data?: MftlConfigFile; config?: MftlConfigFile }>(
      "/api/admin/settings/config-file/reset",
      { method: "POST", body: "{}" }
    );
    return (raw.data ?? raw.config) as MftlConfigFile;
  },
};
