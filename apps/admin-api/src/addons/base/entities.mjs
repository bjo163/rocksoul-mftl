import { defineEntity, p } from "@mikro-orm/sqlite";

export class AdminUser {}
export class AdminAuditEvent {}

export const AdminUserSchema = defineEntity({
  name: "AdminUser",
  class: AdminUser,
  tableName: "admin_user",
  properties: {
    id: p.string().primary(),
    email: p.string({ unique: true }),
    subject: p.string(),
    role: p.string(),
    isBot: p.boolean().default(false),
    active: p.boolean().default(true),
    createdAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});

export const AdminAuditEventSchema = defineEntity({
  name: "AdminAuditEvent",
  class: AdminAuditEvent,
  tableName: "admin_audit_event",
  properties: {
    id: p.string().primary(),
    actor: p.string(),
    action: p.string(),
    objectKey: p.string().nullable(),
    draftId: p.string().nullable(),
    detailJson: p.text(),
    occurredAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
