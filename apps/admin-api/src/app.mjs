import Fastify from "fastify";
import { loadRegistry } from "./registry.mjs";
import { createOrm, repoRoot } from "./orm.mjs";
import { createSsoAuthenticator } from "./auth.mjs";
import { createModelRoutes } from "./model/routes.mjs";
import { AdminUser } from "./addons/base/entities.mjs";
import { createAuthService } from "./addons/auth/service.mjs";
import { scanBaseline, importBaseline } from "./addons/corpus-snapshot/import.mjs";
import { registerCors } from "./http/cors.mjs";
import { registerErrorHandling } from "./http/error-handler.mjs";
import { registerAddonRoutes } from "./http/route-adapter.mjs";

function createAuthenticator({ orm, env, authService }) {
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

  return async function authenticate(request) {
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
}

export async function buildAdminApp({ env = process.env, orm: providedOrm } = {}) {
  const registry = await loadRegistry();
  const orm = providedOrm ?? (await createOrm({ registry, dbName: env.MFTL_ADMIN_DB_PATH }));
  await orm.migrator.up();

  if (!providedOrm && env.MFTL_ADMIN_AUTO_IMPORT !== "false") {
    const scan = scanBaseline({ repoRoot });
    if (scan.errors.length === 0) {
      await importBaseline(orm, scan);
    }
  }

  const now = () => new Date();
  const authService = createAuthService({ orm, env, now });
  const authenticate = createAuthenticator({ orm, env, authService });

  const app = Fastify({
    bodyLimit: Number(env.MFTL_ADMIN_MAX_BODY_BYTES || 1_048_576),
    logger: env.MFTL_ADMIN_LOG === "true",
    disableRequestLogging: env.MFTL_ADMIN_LOG !== "true",
  });

  await registerCors(app, env);
  registerErrorHandling(app);

  app.addHook("onSend", async (_request, reply, payload) => {
    if (!reply.hasHeader("cache-control")) {
      reply.header("cache-control", "no-store");
    }
    return payload;
  });

  if (!providedOrm) {
    app.addHook("onClose", async () => {
      await orm.close(true);
    });
  }

  app.get("/health", async () => ({ status: "ok", service: "mftl-admin-api" }));

  const ctx = { orm, repoRoot, env, authenticate, authService, registry, now };
  const routeList = [...registry.collectRoutes(ctx), ...createModelRoutes(ctx)];
  registerAddonRoutes(app, routeList);

  await app.ready();
  return { app, server: app.server, orm, registry, authService };
}
