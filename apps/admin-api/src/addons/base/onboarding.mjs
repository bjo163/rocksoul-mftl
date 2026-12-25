import { timingSafeEqual, randomUUID } from "node:crypto";
import { AdminUser } from "./entities.mjs";
import { AdminServiceError } from "./errors.mjs";
import { audit } from "./audit.mjs";
import { SYSTEM_BOT_ID } from "./system-user.mjs";

function safeTokenEqual(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string" || !actual || !expected) return false;
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export function createOnboardingService({ orm, env = process.env, now = () => new Date() }) {
  async function status() {
    const em = orm.em.fork();
    const existing = await em.findOne(AdminUser, { role: "admin", isBot: false });
    const bot = await em.findOne(AdminUser, { id: SYSTEM_BOT_ID });
    return {
      setupRequired: !existing,
      defaultUsers: { bot: Boolean(bot), superadmin: Boolean(existing) },
    };
  }

  async function complete(actor, input) {
    const bootstrapToken = env.MFTL_BOOTSTRAP_TOKEN;
    if (!bootstrapToken) {
      throw new AdminServiceError(503, "setup_not_configured", "MFTL_BOOTSTRAP_TOKEN is not configured on this server.");
    }
    if (!safeTokenEqual(input?.bootstrapToken, bootstrapToken)) {
      throw new AdminServiceError(403, "invalid_bootstrap_token", "The bootstrap token is invalid.");
    }

    return orm.em.transactional(async (em) => {
      const existingAdmin = await em.findOne(AdminUser, { role: "admin", isBot: false });
      if (existingAdmin) throw new AdminServiceError(409, "setup_already_done", "An admin already exists.");

      const timestamp = now();
      const normalizedEmail = actor.email.trim().toLowerCase();
      let user = await em.findOne(AdminUser, { email: normalizedEmail });
      if (user) {
        if (user.isBot) throw new AdminServiceError(403, "bot_forbidden", "Cannot onboard over the system bot user.");
        user.role = "admin";
        user.subject = actor.subject;
        user.active = true;
        user.writeUid = user.id;
        user.writeDate = timestamp;
      } else {
        const userId = randomUUID();
        user = em.create(AdminUser, {
          id: userId,
          email: normalizedEmail,
          subject: actor.subject,
          role: "admin",
          isBot: false,
          active: true,
          createdAt: timestamp,
          createUid: userId,
          createDate: timestamp,
          writeUid: userId,
          writeDate: timestamp,
        });
        em.persist(user);
      }
      audit(em, normalizedEmail, "onboarding.completed", null, null, { subject: actor.subject }, timestamp, user.id);
      await em.flush();

      return { ...actor, id: user.id, email: normalizedEmail, roles: [...new Set([...actor.roles, "admin"])] };
    });
  }

  return { status, complete };
}
