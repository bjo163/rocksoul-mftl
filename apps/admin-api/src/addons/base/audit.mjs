import { randomUUID } from "node:crypto";
import { AdminAuditEvent } from "./entities.mjs";

export function audit(em, actor, action, objectKey, draftId, detail, now) {
  em.persist(em.create(AdminAuditEvent, {
    id: randomUUID(),
    actor,
    action,
    objectKey: objectKey ?? null,
    draftId: draftId ?? null,
    detailJson: JSON.stringify(detail ?? {}),
    occurredAt: now,
  }));
}

export async function listAudit(orm, limit = 100) {
  const em = orm.em.fork();
  const events = await em.find(AdminAuditEvent, {}, {
    orderBy: { occurredAt: "desc" },
    limit: Math.min(Math.max(Number(limit) || 100, 1), 500),
  });
  return events.map((event) => ({ ...event, detail: JSON.parse(event.detailJson), detailJson: undefined }));
}
