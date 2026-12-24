import { defineModel } from "../../model/define.mjs";
import { AdminUser } from "../base/entities.mjs";

export const AdminUserModel = defineModel({
  name: "admin_user",
  label: "Admin user",
  description: "Persisted admin identities granted through onboarding or group mapping.",
  entity: AdminUser,
  fields: {
    id: { type: "string", readonly: true },
    email: { type: "string", required: true, unique: true },
    subject: { type: "string", required: true },
    role: { type: "selection", required: true, options: ["admin", "reviewer", "editor"] },
    createdAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["read"],
    reviewer: ["read"],
    admin: ["create", "read", "write", "unlink"],
  },
  canUpdate: (current, incoming, actor) => {
    if (current.email !== actor.email) return true;
    if (incoming.email !== undefined && incoming.email !== actor.email) return false;
    if (incoming.role !== undefined && current.role === "admin" && incoming.role !== "admin") return false;
    return true;
  },
  canUnlink: (record, actor) => record.email !== actor.email,
});
