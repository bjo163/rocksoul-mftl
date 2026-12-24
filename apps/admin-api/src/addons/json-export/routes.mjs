import { withRoles } from "../base/guards.mjs";
import { createExportService } from "./export.mjs";

export function routes(ctx) {
  const exporter = createExportService({ orm: ctx.orm });

  return [
    {
      method: "POST",
      path: "/api/admin/export",
      handler: withRoles(ctx, ["reviewer", "admin"], async (actor, frame) => frame.send(200, { data: await exporter.exportApproved(actor) })),
    },
  ];
}
