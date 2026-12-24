import { defineModel } from "../../model/define.mjs";
import { AdminAuditEvent } from "./entities.mjs";

export const AdminAuditEventModel = defineModel({
  name: "admin_audit_event",
  label: "Admin audit event",
  description: "Immutable trail of onboarding, draft, export, and model operations.",
  entity: AdminAuditEvent,
  readOnly: true,
  fields: {
    id: { type: "string", readonly: true },
    actor: { type: "string", required: true },
    action: { type: "string", required: true },
    objectKey: { type: "string" },
    draftId: { type: "string" },
    detail: { type: "json", prop: "detailJson" },
    occurredAt: { type: "datetime", readonly: true },
  },
  access: {
    reviewer: ["read"],
    admin: ["read"],
  },
});
