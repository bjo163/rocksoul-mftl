import { Migration } from "@mikro-orm/migrations";

export class Migration20261226000300 extends Migration {
  async up() {
    this.addSql(`create table if not exists "admin_task" (
      "id" text not null primary key,
      "title" text not null,
      "description" text null,
      "status" text not null,
      "priority" text not null,
      "assignee" text null,
      "due_at" datetime null,
      "draft_ref" text null,
      "version" integer not null,
      "created_by" text not null,
      "updated_by" text not null,
      "created_at" datetime not null,
      "updated_at" datetime not null
    );`);
    this.addSql(`create index if not exists "admin_task_status_updated_index" on "admin_task" ("status", "updated_at");`);
    this.addSql(`create index if not exists "admin_task_draft_ref_index" on "admin_task" ("draft_ref");`);
  }

  async down() {
    throw new Error("Task history is retained; destructive down migration is disabled.");
  }
}
