import { withRoles } from "../base/guards.mjs";
import { createDraftService } from "./service.mjs";

const EDITOR = ["editor", "admin"];
const REVIEWER = ["reviewer", "admin"];

export function routes(ctx) {
  const drafts = createDraftService({ orm: ctx.orm, repoRoot: ctx.repoRoot });

  return [
    {
      method: "GET",
      path: "/api/admin/drafts",
      handler: withRoles(ctx, ["editor", "reviewer", "admin"], async (actor, frame) =>
        frame.send(200, { data: await drafts.listDrafts({ status: frame.query.get("status") || undefined, kind: frame.query.get("kind") || undefined }) })
      ),
    },
    {
      method: "POST",
      path: "/api/admin/drafts",
      handler: withRoles(ctx, EDITOR, async (actor, frame) => frame.send(201, { data: await drafts.createDraft(actor, frame.body) })),
    },
    {
      method: "GET",
      path: "/api/admin/drafts/:id",
      handler: withRoles(ctx, ["editor", "reviewer", "admin"], async (actor, frame) => frame.send(200, { data: await drafts.getDraft(frame.params.id) })),
    },
    {
      method: "PUT",
      path: "/api/admin/drafts/:id",
      handler: withRoles(ctx, EDITOR, async (actor, frame) => frame.send(200, { data: await drafts.updateDraft(actor, frame.params.id, frame.body) })),
    },
    {
      method: "DELETE",
      path: "/api/admin/drafts/:id",
      handler: withRoles(ctx, EDITOR, async (actor, frame) => frame.send(200, { data: await drafts.cancelDraft(actor, frame.params.id) })),
    },
    {
      method: "POST",
      path: "/api/admin/drafts/:id/submit",
      handler: withRoles(ctx, EDITOR, async (actor, frame) => frame.send(200, { data: await drafts.submitDraft(actor, frame.params.id) })),
    },
    {
      method: "POST",
      path: "/api/admin/drafts/:id/review",
      handler: withRoles(ctx, REVIEWER, async (actor, frame) => frame.send(200, { data: await drafts.reviewDraft(actor, frame.params.id, frame.body) })),
    },
  ];
}
