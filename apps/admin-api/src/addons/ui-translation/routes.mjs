import { withRoles } from "../base/guards.mjs";
import { audit } from "../base/audit.mjs";
import { UiTranslation } from "./entities.mjs";

export function routes(ctx) {
  return [
    {
      method: "POST",
      path: "/api/admin/ui-translations/export",
      handler: withRoles(ctx, ["editor", "reviewer", "admin"], async (actor, frame) => {
        const em = ctx.orm.em.fork();
        const rows = await em.find(UiTranslation, {}, { orderBy: { key: "asc", locale: "asc" } });
        const entries = rows.map((row) => ({ key: row.key, locale: row.locale, value: row.value }));
        const timestamp = (ctx.now ?? (() => new Date()))();
        const output = {
          format: "mftl-ui-translations.v1",
          generatedAt: timestamp.toISOString(),
          generatedBy: actor.email,
          entries,
        };
        audit(em, actor.email, "ui_translations.exported", null, null, { count: entries.length }, timestamp);
        await em.flush();
        return frame.send(200, { data: output });
      }),
    },
  ];
}
