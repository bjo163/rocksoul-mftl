import { defineEntity, p } from "@mikro-orm/sqlite";

export class AdminDraft {}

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
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
