import { defineModel } from "../../model/define.mjs";
import { AdminSetting } from "./entities.mjs";

export const AdminSettingModel = defineModel({
  name: "admin_setting",
  label: "Workspace setting",
  description: "Key-value configuration for the admin workspace.",
  entity: AdminSetting,
  fields: {
    id: { type: "string", readonly: true },
    key: { type: "string", required: true, unique: true, maxLength: 120 },
    value: { type: "text", required: true, maxLength: 4000 },
    description: { type: "text", maxLength: 2000 },
    updatedBy: { type: "string", readonly: true },
    updatedAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["read"],
    reviewer: ["read"],
    admin: ["create", "read", "write", "unlink"],
  },
});
