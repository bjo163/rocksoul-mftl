import { identityOnly } from "../base/guards.mjs";
import { createAuthService } from "./service.mjs";

export function routes(ctx) {
  const authService = ctx.authService ?? createAuthService({ orm: ctx.orm, env: ctx.env, now: ctx.now });

  const routeDefinitions = [
    {
      method: "GET",
      path: "/api/auth/setup-status",
      aliasPath: "/api/admin/auth/setup-status",
      handler: async (frame) => {
        const result = await authService.setupStatus();
        return frame.send(200, result);
      },
    },
    {
      method: "POST",
      path: "/api/auth/setup-admin",
      aliasPath: "/api/admin/auth/setup-admin",
      handler: async (frame) => {
        const { email, password, name, bootstrapToken } = frame.body || {};
        const userAgent = frame.req.headers["user-agent"];
        const result = await authService.setupAdmin({ email, password, name, bootstrapToken, userAgent });
        return frame.send(201, result);
      },
    },
    {
      method: "POST",
      path: "/api/auth/register",
      aliasPath: "/api/admin/auth/register",
      handler: async (frame) => {
        const { email, password, name } = frame.body || {};
        const result = await authService.register({ email, password, name });
        return frame.send(201, result);
      },
    },
    {
      method: "POST",
      path: "/api/auth/login",
      aliasPath: "/api/admin/auth/login",
      handler: async (frame) => {
        const { email, password } = frame.body || {};
        const userAgent = frame.req.headers["user-agent"];
        const result = await authService.login({ email, password, userAgent });
        return frame.send(200, result);
      },
    },
    {
      method: "POST",
      path: "/api/auth/forgot-password",
      aliasPath: "/api/admin/auth/forgot-password",
      handler: async (frame) => {
        const { email } = frame.body || {};
        const result = await authService.forgotPassword({ email });
        return frame.send(200, result);
      },
    },
    {
      method: "POST",
      path: "/api/auth/reset-password",
      aliasPath: "/api/admin/auth/reset-password",
      handler: async (frame) => {
        const { resetToken, newPassword } = frame.body || {};
        const result = await authService.resetPassword({ resetToken, newPassword });
        return frame.send(200, result);
      },
    },
    {
      method: "POST",
      path: "/api/auth/logout",
      aliasPath: "/api/admin/auth/logout",
      handler: identityOnly(ctx, async (actor, frame) => {
        let token = frame.body?.token;
        if (!token) {
          const authHeader = frame.req.headers["authorization"] || frame.req.headers["Authorization"];
          if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
            token = authHeader.slice(7).trim();
          }
        }
        const result = await authService.logout({ token });
        return frame.send(200, result);
      }),
    },
    {
      method: "GET",
      path: "/api/auth/profile",
      aliasPath: "/api/admin/auth/profile",
      handler: identityOnly(ctx, async (actor, frame) => {
        const userId = actor.id || actor.email;
        const result = await authService.getProfile(userId);
        return frame.send(200, result);
      }),
    },
    {
      method: "PUT",
      path: "/api/auth/profile",
      aliasPath: "/api/admin/auth/profile",
      handler: identityOnly(ctx, async (actor, frame) => {
        const userId = actor.id || actor.email;
        const { name } = frame.body || {};
        const result = await authService.updateProfile({ userId, name });
        return frame.send(200, result);
      }),
    },
    {
      method: "POST",
      path: "/api/auth/change-password",
      aliasPath: "/api/admin/auth/change-password",
      handler: identityOnly(ctx, async (actor, frame) => {
        const userId = actor.id || actor.email;
        const { currentPassword, newPassword } = frame.body || {};
        const result = await authService.changePassword({ userId, currentPassword, newPassword });
        return frame.send(200, result);
      }),
    },
  ];

  return routeDefinitions.flatMap((def) => {
    const list = [{ method: def.method, path: def.path, handler: def.handler }];
    if (def.aliasPath) {
      list.push({ method: def.method, path: def.aliasPath, handler: def.handler });
    }
    return list;
  });
}
