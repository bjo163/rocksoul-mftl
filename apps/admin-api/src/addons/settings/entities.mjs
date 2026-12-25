import { defineEntity, p } from "@mikro-orm/sqlite";

export class AdminSetting {}

export const AdminSettingSchema = defineEntity({
  name: "AdminSetting",
  class: AdminSetting,
  tableName: "admin_setting",
  properties: {
    id: p.string().primary(),
    key: p.string({ unique: true }),
    value: p.text(),
    description: p.text().nullable(),
    updatedBy: p.string(),
    updatedAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
