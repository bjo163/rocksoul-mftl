import { Migration } from "@mikro-orm/migrations";

export class Migration20261227000100 extends Migration {
  async up() {
    this.addSql(`delete from "ui_translation" where rowid not in (select max(rowid) from "ui_translation" group by "key", "locale");`);
    this.addSql(`drop index if exists "ui_translation_key_locale_index";`);
    this.addSql(`create unique index if not exists "ui_translation_key_locale_unique" on "ui_translation" ("key", "locale");`);
  }

  async down() {
    throw new Error("Translation uniqueness history is retained; destructive down migration is disabled.");
  }
}
