import { Migration } from "@mikro-orm/migrations";
import { addOdooAuditColumns } from "../../base/migrations/audit-columns.mjs";

export class Migration20261229000500 extends Migration {
  async up() {
    await addOdooAuditColumns(this, "ui_translation", { createCol: "updated_at", writeCol: "updated_at" });
  }

  async down() {
    throw new Error("Translation metadata history is retained; destructive down migration is disabled.");
  }
}
