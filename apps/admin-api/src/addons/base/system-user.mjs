export const SYSTEM_BOT_ID = "mftl-bot";
export const SYSTEM_BOT_EMAIL = "bot@mftl.local";
export const SYSTEM_BOT_SUBJECT = "MFTL Bot";
export const SYSTEM_BOT_ROLE = "bot";

export async function resolveActorUid(em, actor) {
  if (actor?.id && typeof actor.id === "string") {
    return actor.id;
  }
  const email = typeof actor === "string" ? actor : actor?.email;
  if (typeof email === "string" && email.includes("@")) {
    const normalized = email.trim().toLowerCase();
    if (normalized === SYSTEM_BOT_EMAIL) return SYSTEM_BOT_ID;
    const rows = await em.getConnection().execute(
      `select "id" from "admin_user" where lower("email") = ? limit 1`,
      [normalized]
    );
    if (rows?.[0]?.id) return rows[0].id;
  }
  return SYSTEM_BOT_ID;
}
