import { defineModel } from "../../model/define.mjs";
import { AdminTask } from "./entities.mjs";

export const AdminTaskModel = defineModel({
  name: "admin_task",
  label: "Team task",
  description: "Operational task for the admin team, optionally linked to a draft.",
  entity: AdminTask,
  optimisticLock: true,
  fields: {
    id: { type: "string", readonly: true },
    title: { type: "string", required: true, maxLength: 200 },
    description: { type: "text", maxLength: 8000 },
    status: { type: "selection", required: true, options: ["open", "in_progress", "blocked", "done"], default: "open" },
    priority: { type: "selection", required: true, options: ["p0", "p1", "p2"], default: "p1" },
    assignee: { type: "string", maxLength: 320 },
    dueAt: { type: "datetime" },
    draftId: { type: "m2o", ref: "admin_draft", prop: "draftRef" },
    version: { type: "integer", required: true, default: 1 },
    createdBy: { type: "string", readonly: true },
    updatedBy: { type: "string", readonly: true },
    createdAt: { type: "datetime", readonly: true },
    updatedAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["create", "read", "write"],
    reviewer: ["read"],
    admin: ["create", "read", "write", "unlink"],
  },
});
