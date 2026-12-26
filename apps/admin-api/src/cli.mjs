import { loadRegistry } from "./registry.mjs";
import { createOrm, repoRoot } from "./orm.mjs";
import { scanBaseline, importBaseline } from "./addons/corpus-snapshot/import.mjs";

const [command, ...args] = process.argv.slice(2);

try {
  if (command === "import") {
    const scan = scanBaseline({ repoRoot });
    console.log(JSON.stringify({ dryRun: args.includes("--dry-run"), scanned: scan.objects.length, counts: scan.counts, errors: scan.errors }, null, 2));
    if (scan.errors.length) process.exitCode = 1;
    if (args.includes("--dry-run")) process.exit(0);
    if (!args.includes("--apply")) throw new Error("Import is non-writing by default. Pass --apply to store immutable snapshots in SQLite.");
    const registry = await loadRegistry();
    const orm = await createOrm({ registry });
    try {
      await orm.migrator.up();
      const result = await importBaseline(orm, scan);
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await orm.close(true);
    }
  } else if (command === "status") {
    const registry = await loadRegistry();
    const orm = await createOrm({ registry });
    try {
      await orm.migrator.up();
      const conn = orm.em.getConnection();
      const tables = [
        "admin_user",
        "admin_audit_event",
        "admin_canonical_snapshot",
        "admin_draft",
        "admin_setting",
        "admin_task",
        "ui_translation",
        "admin_user_credential",
        "admin_session",
      ];
      const report = {};
      for (const table of tables) {
        const [{ total }] = await conn.execute(`select count(*) as total from "${table}"`);
        const [{ missing }] = await conn.execute(
          `select count(*) as missing from "${table}" where create_uid is null or create_date is null or write_uid is null or write_date is null`
        );
        report[table] = { total, missingMetadata: missing ?? 0 };
      }
      const users = await conn.execute(
        `select id, email, subject, role, is_bot, active, create_uid, write_uid from admin_user order by is_bot desc, created_at asc`
      );
      const snapshotsByKind = await conn.execute(
        `select kind, count(*) as count from admin_canonical_snapshot group by kind order by kind`
      );
      console.log(JSON.stringify({ status: "ok", report, users, snapshotsByKind }, null, 2));
    } finally {
      await orm.close(true);
    }
  } else if (command === "migrate") {
    const registry = await loadRegistry();
    const orm = await createOrm({ registry });
    try {
      await orm.migrator.up();
      const connection = orm.em.getConnection();
      const rows = await connection.execute("select name from sqlite_master where type='table' order by name");
      console.log(JSON.stringify({ status: "migrations_applied", addons: registry.order, tables: rows.map((row) => row.name) }, null, 2));
    } finally {
      await orm.close(true);
    }
  } else {
    throw new Error("Usage: node src/cli.mjs status | migrate | import --dry-run | import --apply");
  }
} catch (error) {
  console.error(`Admin CLI failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
