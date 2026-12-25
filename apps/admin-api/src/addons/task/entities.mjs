import { defineEntity, p } from "@mikro-orm/sqlite";

export class AdminTask {}

export const AdminTaskSchema = defineEntity({
  name: "AdminTask",
  class: AdminTask,
  tableName: "admin_task",
  properties: {
    id: p.string().primary(),
    title: p.string(),
    description: p.text().nullable(),
    status: p.string(),
    priority: p.string(),
    assignee: p.string().nullable(),
    dueAt: p.datetime().nullable(),
    draftRef: p.string().nullable(),
    version: p.integer(),
    createdBy: p.string(),
    updatedBy: p.string(),
    createdAt: p.datetime(),
    updatedAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
