import { defineEntity, p } from "@mikro-orm/sqlite";

export class AdminUserCredential {}
export class AdminSession {}

export const AdminUserCredentialSchema = defineEntity({
  name: "AdminUserCredential",
  class: AdminUserCredential,
  tableName: "admin_user_credential",
  properties: {
    id: p.string().primary(),
    userId: p.string({ unique: true }),
    passwordHash: p.string(),
    salt: p.string(),
    resetToken: p.string().nullable(),
    resetTokenExpiresAt: p.datetime().nullable(),
    lastLoginAt: p.datetime().nullable(),
    createdAt: p.datetime(),
    updatedAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});

export const AdminSessionSchema = defineEntity({
  name: "AdminSession",
  class: AdminSession,
  tableName: "admin_session",
  properties: {
    id: p.string().primary(),
    userId: p.string(),
    token: p.string({ unique: true }),
    userAgent: p.string().nullable(),
    expiresAt: p.datetime(),
    createdAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
