import { Migration } from "@mikro-orm/migrations";

export class Migration20261226000100 extends Migration {
  async up() {
    this.addSql(`create table if not exists "admin_setting" (
      "id" text not null primary key,
      "key" text not null unique,
      "value" text not null,
      "description" text null,
      "updated_by" text not null,
      "updated_at" datetime not null
    );`);
  }

  async down() {
    throw new Error("Setting history is retained; destructive down migration is disabled.");
  }
}
