import { SYSTEM_BOT_ID } from "../system-user.mjs";

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

export async function addOdooAuditColumns(migration, table, { createCol, writeCol }) {
  const cols = await migration.execute(`pragma table_info("${table}")`);
  if (!cols.length) return;
  const names = new Set(cols.map((col) => col.name));

  if (!names.has("create_uid")) {
    migration.addSql(`alter table "${table}" add column "create_uid" text null;`);
  }
  if (!names.has("create_date")) {
    migration.addSql(`alter table "${table}" add column "create_date" datetime null;`);
  }
  if (!names.has("write_uid")) {
    migration.addSql(`alter table "${table}" add column "write_uid" text null;`);
  }
  if (!names.has("write_date")) {
    migration.addSql(`alter table "${table}" add column "write_date" datetime null;`);
  }

  const botLit = sqlString(SYSTEM_BOT_ID);
  migration.addSql(
    `update "${table}" set
      "create_uid" = coalesce("create_uid", ${botLit}),
      "create_date" = coalesce("create_date", "${createCol}"),
      "write_uid" = coalesce("write_uid", ${botLit}),
      "write_date" = coalesce("write_date", "${writeCol}");`
  );
}
