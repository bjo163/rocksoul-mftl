import { repoRoot, createOrm } from "./orm.mjs";
import { scanBaseline, importBaseline } from "./services/baseline-import.mjs";

const [command, ...args] = process.argv.slice(2);

try {
  if (command === "import") {
    const scan = scanBaseline({ repoRoot });
    console.log(JSON.stringify({ dryRun: args.includes("--dry-run"), scanned: scan.objects.length, counts: scan.counts, errors: scan.errors }, null, 2));
    if (scan.errors.length) process.exitCode = 1;
    if (args.includes("--dry-run")) process.exit(0);
    if (!args.includes("--apply")) throw new Error("Import is non-writing by default. Pass --apply to store immutable snapshots in SQLite.");
    const orm = await createOrm();
    try {
      await orm.migrator.up();
      const result = await importBaseline(orm, scan);
      console.log(JSON.stringify(result, null, 2));
    } finally {
      await orm.close(true);
    }
  } else if (command === "migrate") {
    const orm = await createOrm();
    try {
      await orm.migrator.up();
      const connection = orm.em.getConnection();
      const rows = await connection.execute("select name from sqlite_master where type='table' order by name");
      console.log(JSON.stringify({ status: "migrations_applied", tables: rows.map((row) => row.name) }, null, 2));
    } finally {
      await orm.close(true);
    }
  } else {
    throw new Error("Usage: node src/cli.mjs migrate | import --dry-run | import --apply");
  }
} catch (error) {
  console.error(`Admin CLI failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
