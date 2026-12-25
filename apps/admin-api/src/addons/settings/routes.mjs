import { requireRole } from "../base/guards.mjs";
import { audit } from "../base/audit.mjs";
import { AdminServiceError } from "../base/errors.mjs";
import { readConfigFile, writeConfigFile, resetConfigFile } from "./config-file.mjs";

export function routes(ctx) {
  return [
    {
      method: "GET",
      path: "/api/admin/settings/config-file",
      handler: requireRole(ctx, ["admin", "reviewer", "editor"], async (actor, frame) => {
        const config = readConfigFile(ctx.repoRoot);
        return frame.send(200, { ok: true, config });
      }),
    },
    {
      method: "PUT",
      path: "/api/admin/settings/config-file",
      handler: requireRole(ctx, ["admin"], async (actor, frame) => {
        const body = frame.body ?? {};
        if (!body || typeof body !== "object" || !body.config) {
          throw new AdminServiceError(400, "invalid_body", "Request body must contain 'config'.");
        }
        const result = writeConfigFile(ctx.repoRoot, body.config, actor);
        const em = ctx.orm.em.fork();
        const timestamp = (ctx.now ?? (() => new Date()))();
        audit(
          em,
          actor.email,
          "settings.config_file_updated",
          "config/mftl.config.json",
          null,
          { updatedBy: actor.email },
          timestamp
        );
        await em.flush();
        return frame.send(200, { ok: true, config: result.config });
      }),
    },
    {
      method: "POST",
      path: "/api/admin/settings/config-file/reset",
      handler: requireRole(ctx, ["admin"], async (actor, frame) => {
        const result = resetConfigFile(ctx.repoRoot, actor);
        const em = ctx.orm.em.fork();
        const timestamp = (ctx.now ?? (() => new Date()))();
        audit(
          em,
          actor.email,
          "settings.config_file_reset",
          "config/mftl.config.json",
          null,
          { resetBy: actor.email },
          timestamp
        );
        await em.flush();
        return frame.send(200, { ok: true, config: result.config });
      }),
    },
  ];
}
