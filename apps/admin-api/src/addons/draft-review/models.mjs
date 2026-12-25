import { defineModel } from "../../model/define.mjs";
import { AdminDraft } from "./entities.mjs";

export const AdminDraftModel = defineModel({
  name: "admin_draft",
  label: "Admin draft",
  description: "Proposed change over a canonical snapshot; writes stay in the review workflow routes.",
  entity: AdminDraft,
  readOnly: true,
  fields: {
    id: { type: "string", readonly: true },
    objectKey: { type: "string", required: true },
    kind: { type: "selection", required: true, options: ["records", "candidates", "objects", "entities", "claims", "sources", "evidence", "drift", "benchmarks"] },
    objectId: { type: "string", required: true },
    operation: { type: "selection", required: true, options: ["create", "update", "archive"] },
    status: { type: "selection", required: true, options: ["draft", "in_review", "approved", "exported", "rejected", "cancelled"] },
    baseHash: { type: "string" },
    payload: { type: "json", prop: "payloadJson" },
    version: { type: "integer", required: true },
    createdBy: { type: "string", required: true },
    updatedBy: { type: "string", required: true },
    reviewBy: { type: "string" },
    reviewNote: { type: "text" },
    createdAt: { type: "datetime", readonly: true },
    updatedAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["read"],
    reviewer: ["read"],
    admin: ["read"],
  },
});
