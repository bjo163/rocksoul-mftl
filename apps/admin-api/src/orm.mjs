import fs from "node:fs";
import path from "node:path";
import { MikroORM } from "@mikro-orm/core";
import { defineConfig } from "@mikro-orm/sqlite";
import { Migrator } from "@mikro-orm/migrations";
import { AdminAuditEventSchema, AdminDraftSchema, CanonicalSnapshotSchema } from "./entities.mjs";
import { Migration20261224000100 } from "./migrations/Migration20261224000100.mjs";

const appRoot = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(appRoot, "../..");

export function createOrm({ dbName = process.env.MFTL_ADMIN_DB_PATH } = {}) {
  const resolvedDbName = dbName || path.join(repoRoot, "var", "admin", "mftl-admin.sqlite");
  if (resolvedDbName !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(resolvedDbName)), { recursive: true });
  return MikroORM.init(
    defineConfig({
      dbName: resolvedDbName,
      entities: [CanonicalSnapshotSchema, AdminDraftSchema, AdminAuditEventSchema],
      extensions: [Migrator],
      migrations: {
        migrationsList: [Migration20261224000100],
        transactional: true,
        allOrNothing: true,
        dropTables: false,
      },
      allowGlobalContext: false,
      debug: process.env.MFTL_ADMIN_DB_DEBUG === "true",
    })
  );
}

export { appRoot, repoRoot };
