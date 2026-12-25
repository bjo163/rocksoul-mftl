import { Migration } from "@mikro-orm/migrations";
import { addOdooAuditColumns } from "../../base/migrations/audit-columns.mjs";

export class Migration20261229000200 extends Migration {
  async up() {
    await addOdooAuditColumns(this, "admin_user_credential", { createCol: "created_at", writeCol: "updated_at" });
    await addOdooAuditColumns(this, "admin_session", { createCol: "created_at", writeCol: "created_at" });
  }

  async down() {
    throw new Error("Auth metadata history is retained; destructive down migration is disabled.");
  }
}
