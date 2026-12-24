import { withRoles } from "../base/guards.mjs";
import { listObjects } from "./queries.mjs";

export function routes(ctx) {
  return [
    {
      method: "GET",
      path: "/api/admin/objects",
      handler: withRoles(ctx, ["editor", "reviewer", "admin"], async (actor, frame) => {
        const data = await listObjects(ctx.orm, {
          kind: frame.query.get("kind") || undefined,
          search: frame.query.get("search") || "",
        });
        return frame.send(200, { data });
      }),
    },
  ];
}
