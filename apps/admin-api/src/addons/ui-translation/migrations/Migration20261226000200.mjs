import { Migration } from "@mikro-orm/migrations";

export class Migration20261226000200 extends Migration {
  async up() {
    this.addSql(`create table if not exists "ui_translation" (
      "id" text not null primary key,
      "key" text not null,
      "locale" text not null,
      "value" text not null,
      "updated_by" text not null,
      "updated_at" datetime not null
    );`);
    this.addSql(`create index if not exists "ui_translation_key_locale_index" on "ui_translation" ("key", "locale");`);
  }

  async down() {
    throw new Error("Translation history is retained; destructive down migration is disabled.");
  }
}
