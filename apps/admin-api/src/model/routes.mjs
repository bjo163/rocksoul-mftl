import { identityOnly } from "../addons/base/guards.mjs";
import { createModelCrud } from "./crud.mjs";

export function createModelRoutes(ctx) {
  const crud = createModelCrud({ orm: ctx.orm, registry: ctx.registry, now: ctx.now ?? (() => new Date()) });

  return [
    {
      method: "GET",
      path: "/api/admin/models",
      handler: identityOnly(ctx, (actor, frame) => frame.send(200, { data: crud.listModels(actor) })),
    },
    {
      method: "GET",
      path: "/api/admin/models/:model",
      handler: identityOnly(ctx, (actor, frame) => frame.send(200, { data: crud.metadata(frame.params.model, actor) })),
    },
    {
      method: "GET",
      path: "/api/admin/models/:model/records",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(200, await crud.list(frame.params.model, actor, frame.query))),
    },
    {
      method: "GET",
      path: "/api/admin/models/:model/records/:id",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(200, { data: await crud.get(frame.params.model, actor, frame.params.id) })),
    },
    {
      method: "POST",
      path: "/api/admin/models/:model/records",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(201, { data: await crud.create(frame.params.model, actor, frame.body) })),
    },
    {
      method: "PUT",
      path: "/api/admin/models/:model/records/:id",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(200, { data: await crud.update(frame.params.model, actor, frame.params.id, frame.body) })),
    },
    {
      method: "DELETE",
      path: "/api/admin/models/:model/records/:id",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(200, { data: await crud.unlink(frame.params.model, actor, frame.params.id) })),
    },
  ];
}
