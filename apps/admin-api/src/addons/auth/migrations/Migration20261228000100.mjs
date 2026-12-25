import { Migration } from "@mikro-orm/migrations";

export class Migration20261228000100 extends Migration {
  async up() {
    this.addSql(`CREATE TABLE IF NOT EXISTS admin_user_credential (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      reset_token TEXT,
      reset_token_expires_at DATETIME,
      last_login_at DATETIME,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL
    );`);

    this.addSql(`CREATE TABLE IF NOT EXISTS admin_session (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      user_agent TEXT,
      expires_at DATETIME NOT NULL,
      created_at DATETIME NOT NULL
    );`);

    this.addSql(`CREATE INDEX IF NOT EXISTS "admin_user_credential_user_id_index" ON "admin_user_credential" ("user_id");`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "admin_session_token_user_id_index" ON "admin_session" ("token", "user_id");`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "admin_session_user_id_index" ON "admin_session" ("user_id");`);
  }

  async down() {
    throw new Error("Auth credential and session history is retained; destructive down migration is disabled.");
  }
}
