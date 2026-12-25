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

const API_BASE = (import.meta.env.VITE_ADMIN_API_BASE || "http://127.0.0.1:8787").replace(/\/$/, "");

export class AdminApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly code: string) {
    super(message);
    this.name = "AdminApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...init.headers },
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("json")) throw new AdminApiError("Admin API did not return JSON.", response.status, "invalid_response");
  const payload = await response.json();
  if (!response.ok) throw new AdminApiError(payload.message || payload.error || `HTTP ${response.status}`, response.status, payload.error || "request_failed");
  return payload.data as T;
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
};
