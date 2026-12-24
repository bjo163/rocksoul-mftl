import { Migration } from "@mikro-orm/migrations";

export class Migration20261225000100 extends Migration {
  async up() {
    this.addSql(`create table if not exists "admin_user" (
      "id" text not null primary key,
      "email" text not null unique,
      "subject" text not null,
      "role" text not null,
      "created_at" datetime not null
    );`);
  }

  async down() {
    throw new Error("Admin identity history is retained; destructive down migration is disabled.");
  }
}
