import { Migration } from "@mikro-orm/migrations";

export class Migration20261224000100 extends Migration {
  async up() {
    this.addSql(`create table if not exists "admin_canonical_snapshot" (
      "id" text not null primary key,
      "object_key" text not null,
      "kind" text not null,
      "object_id" text not null,
      "source_path" text not null,
      "sha256" text not null,
      "raw_json" text not null,
      "imported_at" datetime not null
    );`);
    this.addSql(`create unique index if not exists "admin_canonical_snapshot_object_hash_unique"
      on "admin_canonical_snapshot" ("object_key", "sha256");`);
    this.addSql(`create index if not exists "admin_canonical_snapshot_object_key_index"
      on "admin_canonical_snapshot" ("object_key", "imported_at");`);
    this.addSql(`create table if not exists "admin_draft" (
      "id" text not null primary key,
      "object_key" text not null,
      "kind" text not null,
      "object_id" text not null,
      "operation" text not null,
      "status" text not null,
      "base_hash" text null,
      "payload_json" text not null,
      "version" integer not null,
      "created_by" text not null,
      "updated_by" text not null,
      "review_by" text null,
      "review_note" text null,
      "created_at" datetime not null,
      "updated_at" datetime not null
    );`);
    this.addSql(`create index if not exists "admin_draft_status_updated_index"
      on "admin_draft" ("status", "updated_at");`);
    this.addSql(`create index if not exists "admin_draft_object_key_index"
      on "admin_draft" ("object_key", "updated_at");`);
    this.addSql(`create table if not exists "admin_audit_event" (
      "id" text not null primary key,
      "actor" text not null,
      "action" text not null,
      "object_key" text null,
      "draft_id" text null,
      "detail_json" text not null,
      "occurred_at" datetime not null
    );`);
    this.addSql(`create index if not exists "admin_audit_event_object_time_index"
      on "admin_audit_event" ("object_key", "occurred_at");`);
  }

  async down() {
    throw new Error("Admin workbench history is retained; destructive down migration is disabled.");
  }
}
