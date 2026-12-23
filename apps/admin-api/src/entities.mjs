import { defineEntity, p } from "@mikro-orm/sqlite";

export class CanonicalSnapshot {}
export class AdminDraft {}
export class AdminAuditEvent {}

export const CanonicalSnapshotSchema = defineEntity({
  name: "CanonicalSnapshot",
  class: CanonicalSnapshot,
  tableName: "admin_canonical_snapshot",
  properties: {
    id: p.string().primary(),
    objectKey: p.string(),
    kind: p.string(),
    objectId: p.string(),
    sourcePath: p.string(),
    sha256: p.string(),
    rawJson: p.text(),
    importedAt: p.datetime(),
  },
});

export const AdminDraftSchema = defineEntity({
  name: "AdminDraft",
  class: AdminDraft,
  tableName: "admin_draft",
  properties: {
    id: p.string().primary(),
    objectKey: p.string(),
    kind: p.string(),
    objectId: p.string(),
    operation: p.string(),
    status: p.string(),
    baseHash: p.string().nullable(),
    payloadJson: p.text(),
    version: p.integer(),
    createdBy: p.string(),
    updatedBy: p.string(),
    reviewBy: p.string().nullable(),
    reviewNote: p.text().nullable(),
    createdAt: p.datetime(),
    updatedAt: p.datetime(),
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
  },
});
