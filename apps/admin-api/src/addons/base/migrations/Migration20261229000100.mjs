import { Migration } from "@mikro-orm/migrations";
import { SYSTEM_BOT_EMAIL, SYSTEM_BOT_ID, SYSTEM_BOT_ROLE, SYSTEM_BOT_SUBJECT } from "../system-user.mjs";
import { addOdooAuditColumns } from "./audit-columns.mjs";

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

export class Migration20261229000100 extends Migration {
  async hasColumn(table, column) {
    const rows = await this.execute(`pragma table_info("${table}")`);
    return rows.some((row) => row.name === column);
  }

  async up() {
    if (!(await this.hasColumn("admin_user", "is_bot"))) {
      this.addSql(`alter table "admin_user" add column "is_bot" integer not null default 0;`);
    }
    if (!(await this.hasColumn("admin_user", "active"))) {
      this.addSql(`alter table "admin_user" add column "active" integer not null default 1;`);
    }

    await addOdooAuditColumns(this, "admin_user", { createCol: "created_at", writeCol: "created_at" });
    await addOdooAuditColumns(this, "admin_audit_event", { createCol: "occurred_at", writeCol: "occurred_at" });
    await addOdooAuditColumns(this, "admin_canonical_snapshot", { createCol: "imported_at", writeCol: "imported_at" });
    await addOdooAuditColumns(this, "admin_draft", { createCol: "created_at", writeCol: "updated_at" });

    const nowIso = new Date().toISOString();
    this.addSql(
      `insert or ignore into "admin_user" (
        "id", "email", "subject", "role", "is_bot", "active", "created_at",
        "create_uid", "create_date", "write_uid", "write_date"
      ) values (
        ${sqlString(SYSTEM_BOT_ID)},
        ${sqlString(SYSTEM_BOT_EMAIL)},
        ${sqlString(SYSTEM_BOT_SUBJECT)},
        ${sqlString(SYSTEM_BOT_ROLE)},
        1,
        1,
        ${sqlString(nowIso)},
        ${sqlString(SYSTEM_BOT_ID)},
        ${sqlString(nowIso)},
        ${sqlString(SYSTEM_BOT_ID)},
        ${sqlString(nowIso)}
      );`
    );
  }

  async down() {
    throw new Error("Odoo metadata and system user history are retained; destructive down migration is disabled.");
  }
}
