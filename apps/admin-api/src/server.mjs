import http from "node:http";
import { pathToFileURL } from "node:url";
import { loadRegistry } from "./registry.mjs";
import { createOrm, repoRoot } from "./orm.mjs";
import { createSsoAuthenticator } from "./auth.mjs";
import { createModelRoutes } from "./model/routes.mjs";
import { AdminUser } from "./addons/base/entities.mjs";
import { AdminServiceError } from "./addons/base/errors.mjs";
import { createAuthService } from "./addons/auth/service.mjs";

const maxBodyBytes = Number(process.env.MFTL_ADMIN_MAX_BODY_BYTES || 1_048_576);

function sendJson(response, status, body, corsHeaders = {}) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...corsHeaders });
  response.end(JSON.stringify(body));
}

function buildCorsChecker(env) {
  const allowedOrigins = new Set(
    String(env.MFTL_ADMIN_CORS_ORIGINS || "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
  return function corsFor(request) {
    const origin = request.headers.origin;
    if (!origin) return {};
    if (!allowedOrigins.has(origin)) throw new AdminServiceError(403, "origin_forbidden", "This origin is not allowed.");
    return {
      "access-control-allow-origin": origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
      "access-control-allow-headers": "content-type, authorization, x-mftl-proxy-token, x-mftl-auth-user, x-mftl-auth-email, x-mftl-auth-groups",
      vary: "Origin",
    };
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

function matchRoute(pattern, pathname) {
  const patternSegments = pattern.split("/").filter(Boolean);
  const pathSegments = pathname.split("/").filter(Boolean);
  if (patternSegments.length !== pathSegments.length) return null;
  const params = {};
  for (let index = 0; index < patternSegments.length; index += 1) {
    const expected = patternSegments[index];
    const actual = pathSegments[index];
    if (expected.startsWith(":")) params[expected.slice(1)] = decodeURIComponent(actual);
    else if (expected !== actual) return null;
  }
  return params;
}

function createHandler({ routes, authenticate, corsFor }) {
  return async (request, response) => {
    let corsHeaders = {};
    try {
      corsHeaders = corsFor(request);
      if (request.method === "OPTIONS") {
        response.writeHead(204, corsHeaders);
        return response.end();
      }

      const url = new URL(request.url || "/", "http://localhost");
      if (request.method === "GET" && url.pathname === "/health") {
        return sendJson(response, 200, { status: "ok", service: "mftl-admin-api" }, corsHeaders);
      }
      if (!url.pathname.startsWith("/api/admin/") && !url.pathname.startsWith("/api/auth/")) {
        return sendJson(response, 404, { error: "not_found" }, corsHeaders);
      }

      const send = (status, body) => sendJson(response, status, body, corsHeaders);
      for (const route of routes) {
        if (route.method !== request.method) continue;
        const params = matchRoute(route.path, url.pathname);
        if (!params) continue;
        const body = ["POST", "PUT"].includes(request.method) ? await readJson(request) : {};
        return await route.handler({ req: request, res: response, params, query: url.searchParams, body, send });
      }
      return send(404, { error: "not_found" });
    } catch (error) {
      if (error instanceof AdminServiceError) {
        return sendJson(response, error.status, { error: error.code, message: error.message, details: error.details }, corsHeaders);
      }
      console.error("admin_api_error", error instanceof Error ? error.message : String(error));
      return sendJson(response, 500, { error: "internal_error" }, corsHeaders);
    }
  };
}

export async function createAdminServer({ env = process.env, orm: providedOrm } = {}) {
  const registry = await loadRegistry();
  const orm = providedOrm ?? (await createOrm({ registry, dbName: env.MFTL_ADMIN_DB_PATH }));
  await orm.migrator.up();

  const now = () => new Date();
  const authService = createAuthService({ orm, env, now });

  let ssoAuthenticator = null;
  if (env.MFTL_SSO_PROXY_TOKEN) {
    ssoAuthenticator = createSsoAuthenticator(env, {
      resolveRoles: async (email) => {
        const em = orm.em.fork();
        const user = await em.findOne(AdminUser, { email });
        return user ? [user.role] : [];
      },
    });
  }

  const authenticate = async (request) => {
    const authHeader = request.headers["authorization"] || request.headers["Authorization"];
    if (typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      if (!token) {
        return { ok: false, status: 401, error: "invalid_bearer_token" };
      }
      const sessionUser = await authService.authenticateSession(token);
      if (!sessionUser) {
        return { ok: false, status: 401, error: "invalid_or_expired_session" };
      }
      return {
        ok: true,
        actor: {
          id: sessionUser.id,
          subject: sessionUser.subject,
          email: sessionUser.email,
          groups: [],
          roles: sessionUser.roles || [sessionUser.role || "editor"],
        },
      };
    }

    const proxyTokenHeader = (env.MFTL_SSO_PROXY_TOKEN_HEADER || "x-mftl-proxy-token").toLowerCase();
    if (request.headers[proxyTokenHeader] && ssoAuthenticator) {
      const res = await ssoAuthenticator(request);
      if (res.ok && res.actor) {
        const em = orm.em.fork();
        const user = await em.findOne(AdminUser, { email: res.actor.email });
        if (user) {
          res.actor.id = user.id;
        }
      }
      return res;
    }

    if (ssoAuthenticator) {
      return ssoAuthenticator(request);
    }

    return { ok: false, status: 401, error: "authentication_required" };
  };

  const ctx = { orm, repoRoot, env, authenticate, authService, registry, now };
  const routes = [...registry.collectRoutes(ctx), ...createModelRoutes(ctx)];
  const server = http.createServer(createHandler({ routes, authenticate, corsFor: buildCorsChecker(env) }));
  return { server, orm, registry, authService };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { server, orm, registry } = await createAdminServer();
  const host = process.env.MFTL_ADMIN_HOST || "127.0.0.1";
  const port = Number(process.env.MFTL_ADMIN_PORT || 8787);
  server.listen(port, host, () =>
    console.log(`MFTL admin API listening on ${host}:${port} (addons: ${registry.order.join(", ")})`)
  );

  async function shutdown() {
    server.close(async () => {
      await orm.close(true);
      process.exit(0);
    });
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
