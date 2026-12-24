import { createOnboardingService } from "./onboarding.mjs";
import { listAudit } from "./audit.mjs";
import { identityOnly, withRoles } from "./guards.mjs";

export function routes(ctx) {
  const onboarding = createOnboardingService({ orm: ctx.orm, env: ctx.env });

  return [
    {
      method: "GET",
      path: "/api/admin/session",
      handler: identityOnly(ctx, (actor, frame) => frame.send(200, { data: actor })),
    },
    {
      method: "GET",
      path: "/api/admin/onboarding/status",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(200, { data: await onboarding.status() })),
    },
    {
      method: "POST",
      path: "/api/admin/onboarding/complete",
      handler: identityOnly(ctx, async (actor, frame) => frame.send(200, { data: await onboarding.complete(actor, frame.body) })),
    },
    {
      method: "GET",
      path: "/api/admin/audit",
      handler: withRoles(ctx, ["reviewer", "admin"], async (actor, frame) =>
        frame.send(200, { data: await listAudit(ctx.orm, frame.query.get("limit")) })
      ),
    },
  ];
}
