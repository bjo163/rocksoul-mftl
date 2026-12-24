import fs from "node:fs";
import path from "node:path";
import { MikroORM } from "@mikro-orm/core";
import { defineConfig } from "@mikro-orm/sqlite";
import { Migrator } from "@mikro-orm/migrations";
import { Migration20261224000100 } from "./migrations/Migration20261224000100.mjs";
import { loadRegistry } from "./registry.mjs";

export const appRoot = path.resolve(import.meta.dirname, "..");
export const repoRoot = path.resolve(appRoot, "../..");

export async function createOrm({ dbName = process.env.MFTL_ADMIN_DB_PATH, registry } = {}) {
  const activeRegistry = registry ?? (await loadRegistry());
  const resolvedDbName = dbName || path.join(repoRoot, "var", "admin", "mftl-admin.sqlite");
  if (resolvedDbName !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(resolvedDbName)), { recursive: true });

  return MikroORM.init(
    defineConfig({
      dbName: resolvedDbName,
      entities: activeRegistry.entities,
      extensions: [Migrator],
      migrations: {
        migrationsList: [Migration20261224000100, ...activeRegistry.migrations],
        transactional: true,
        allOrNothing: true,
        dropTables: false,
      },
      allowGlobalContext: false,
      debug: process.env.MFTL_ADMIN_DB_DEBUG === "true",
    })
  );
}
