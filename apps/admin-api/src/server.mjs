import http from "node:http";
import { createOrm } from "./orm.mjs";
import { createSsoAuthenticator } from "./auth.mjs";
import { createAdminService, AdminServiceError } from "./services/admin-service.mjs";
import { repoRoot } from "./orm.mjs";

const maxBodyBytes = Number(process.env.MFTL_ADMIN_MAX_BODY_BYTES || 1_048_576);
const allowedOrigins = new Set(String(process.env.MFTL_ADMIN_CORS_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean));

function sendJson(response, status, body, corsHeaders = {}) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...corsHeaders });
  response.end(JSON.stringify(body));
}

function corsFor(request) {
  const origin = request.headers.origin;
  if (!origin) return {};
  if (!allowedOrigins.has(origin)) throw new AdminServiceError(403, "origin_forbidden", "This origin is not allowed.");
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type",
    vary: "Origin",
  };
}

async function readJson(request) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBodyBytes) throw new AdminServiceError(413, "body_too_large", "Request body exceeds the configured limit.");
    chunks.push(chunk);
  }
  if (total === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new AdminServiceError(400, "invalid_json", "Request body must be valid JSON.");
  }
}

function requireRole(actor, roles) {
  if (!roles.some((role) => actor.roles.includes(role))) {
    throw new AdminServiceError(403, "role_forbidden", "Your SSO group does not allow this operation.");
  }
}

function handler(service, authenticate) {
  return async (request, response) => {
    let corsHeaders = {};
    try {
      corsHeaders = corsFor(request);
      if (request.method === "OPTIONS") {
        response.writeHead(204, corsHeaders);
        return response.end();
      }
      const url = new URL(request.url || "/", "http://localhost");
      if (request.method === "GET" && url.pathname === "/health") return sendJson(response, 200, { status: "ok", service: "mftl-admin-api" }, corsHeaders);
      if (!url.pathname.startsWith("/api/admin/")) return sendJson(response, 404, { error: "not_found" }, corsHeaders);

      const auth = authenticate(request);
      if (!auth.ok) return sendJson(response, auth.status, { error: auth.error }, corsHeaders);
      const actor = auth.actor;
      const segments = url.pathname.split("/").filter(Boolean).map((segment) => decodeURIComponent(segment));
      const [, , resource, id, action] = segments;

      if (request.method === "GET" && resource === "session") {
        return sendJson(response, 200, { data: actor }, corsHeaders);
      }
      if (request.method === "GET" && resource === "objects") {
        requireRole(actor, ["editor", "reviewer", "admin"]);
        const data = await service.listObjects({ kind: url.searchParams.get("kind") || undefined, search: url.searchParams.get("search") || "" });
        return sendJson(response, 200, { data }, corsHeaders);
      }
      if (request.method === "GET" && resource === "drafts" && !id) {
        requireRole(actor, ["editor", "reviewer", "admin"]);
        const data = await service.listDrafts({ status: url.searchParams.get("status") || undefined, kind: url.searchParams.get("kind") || undefined });
        return sendJson(response, 200, { data }, corsHeaders);
      }
      if (request.method === "POST" && resource === "drafts" && !id) {
        requireRole(actor, ["editor", "admin"]);
        return sendJson(response, 201, { data: await service.createDraft(actor, await readJson(request)) }, corsHeaders);
      }
      if (request.method === "POST" && resource === "export" && !id) {
        requireRole(actor, ["reviewer", "admin"]);
        return sendJson(response, 200, { data: await service.exportApproved(actor) }, corsHeaders);
      }
      if (request.method === "GET" && resource === "audit") {
        requireRole(actor, ["reviewer", "admin"]);
        return sendJson(response, 200, { data: await service.listAudit(url.searchParams.get("limit")) }, corsHeaders);
      }
      if (resource === "drafts" && id) {
        if (request.method === "GET" && !action) {
          requireRole(actor, ["editor", "reviewer", "admin"]);
          return sendJson(response, 200, { data: await service.getDraft(id) }, corsHeaders);
        }
        if (request.method === "PUT" && !action) {
          requireRole(actor, ["editor", "admin"]);
          return sendJson(response, 200, { data: await service.updateDraft(actor, id, await readJson(request)) }, corsHeaders);
        }
        if (request.method === "DELETE" && !action) {
          requireRole(actor, ["editor", "admin"]);
          return sendJson(response, 200, { data: await service.cancelDraft(actor, id) }, corsHeaders);
        }
        if (request.method === "POST" && action === "submit") {
          requireRole(actor, ["editor", "admin"]);
          return sendJson(response, 200, { data: await service.submitDraft(actor, id) }, corsHeaders);
        }
        if (request.method === "POST" && action === "review") {
          requireRole(actor, ["reviewer", "admin"]);
          return sendJson(response, 200, { data: await service.reviewDraft(actor, id, await readJson(request)) }, corsHeaders);
        }
      }
      return sendJson(response, 404, { error: "not_found" }, corsHeaders);
    } catch (error) {
      if (error instanceof AdminServiceError) return sendJson(response, error.status, { error: error.code, message: error.message, details: error.details }, corsHeaders);
      console.error("admin_api_error", error instanceof Error ? error.message : String(error));
      return sendJson(response, 500, { error: "internal_error" }, corsHeaders);
    }
  };
}

const authenticate = createSsoAuthenticator();
const orm = await createOrm();
await orm.migrator.up();
const service = createAdminService({ orm, repoRoot });
const server = http.createServer(handler(service, authenticate));
const host = process.env.MFTL_ADMIN_HOST || "127.0.0.1";
const port = Number(process.env.MFTL_ADMIN_PORT || 8787);
server.listen(port, host, () => console.log(`MFTL admin API listening on ${host}:${port}`));

async function shutdown() {
  server.close(async () => {
    await orm.close(true);
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
