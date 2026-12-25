import { Migration } from "@mikro-orm/migrations";
import { addOdooAuditColumns } from "../../base/migrations/audit-columns.mjs";

export class Migration20261229000400 extends Migration {
  async up() {
    await addOdooAuditColumns(this, "admin_task", { createCol: "created_at", writeCol: "updated_at" });
  }

  async down() {
    throw new Error("Task metadata history is retained; destructive down migration is disabled.");
  }
}
