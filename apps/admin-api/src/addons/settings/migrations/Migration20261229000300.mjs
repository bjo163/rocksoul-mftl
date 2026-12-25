import { Migration } from "@mikro-orm/migrations";
import { addOdooAuditColumns } from "../../base/migrations/audit-columns.mjs";

export class Migration20261229000300 extends Migration {
  async up() {
    await addOdooAuditColumns(this, "admin_setting", { createCol: "updated_at", writeCol: "updated_at" });
  }

  async down() {
    throw new Error("Setting metadata history is retained; destructive down migration is disabled.");
  }
}
