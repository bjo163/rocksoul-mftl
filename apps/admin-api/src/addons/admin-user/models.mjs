import { defineModel } from "../../model/define.mjs";
import { AdminUser } from "../base/entities.mjs";
import { SYSTEM_BOT_ID } from "../base/system-user.mjs";

export const AdminUserModel = defineModel({
  name: "admin_user",
  label: "Admin user",
  description: "Persisted admin identities including the system bot user and onboarded users.",
  entity: AdminUser,
  fields: {
    id: { type: "string", readonly: true },
    email: {
      type: "string",
      required: true,
      unique: true,
      pattern: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$",
      normalize: (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
    },
    subject: {
      type: "string",
      required: true,
      normalize: (value) => (typeof value === "string" ? value.trim() : value),
    },
    role: { type: "selection", required: true, options: ["admin", "reviewer", "editor", "bot"] },
    isBot: { type: "boolean", readonly: true, default: false },
    active: { type: "boolean", default: true },
    createdAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["read"],
    reviewer: ["read"],
    admin: ["create", "read", "write", "unlink"],
  },
  canUpdate: (current, incoming, actor) => {
    if (current.isBot || current.id === SYSTEM_BOT_ID) return false;
    if (incoming.role === "bot") return false;
    const actorEmail = actor.email.trim().toLowerCase();
    if (current.email.toLowerCase() !== actorEmail) return true;
    if (incoming.email !== undefined && String(incoming.email).trim().toLowerCase() !== actorEmail) return false;
    if (incoming.role !== undefined && current.role === "admin" && incoming.role !== "admin") return false;
    if (incoming.active === false) return false;
    return true;
  },
  canUnlink: (record, actor) => {
    if (record.isBot || record.id === SYSTEM_BOT_ID) return false;
    return record.email.toLowerCase() !== actor.email.trim().toLowerCase();
  },
});
