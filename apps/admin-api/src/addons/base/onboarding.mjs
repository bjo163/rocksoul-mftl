import { timingSafeEqual, randomUUID } from "node:crypto";
import { AdminUser } from "./entities.mjs";
import { AdminServiceError } from "./errors.mjs";
import { audit } from "./audit.mjs";

function safeTokenEqual(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string" || !actual || !expected) return false;
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export function createOnboardingService({ orm, env = process.env, now = () => new Date() }) {
  async function status() {
    const em = orm.em.fork();
    const existing = await em.findOne(AdminUser, { role: "admin" });
    return { setupRequired: !existing };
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
      const existingAdmin = await em.findOne(AdminUser, { role: "admin" });
      if (existingAdmin) throw new AdminServiceError(409, "setup_already_done", "An admin already exists.");

      const timestamp = now();
      const normalizedEmail = actor.email.trim().toLowerCase();
      const existingUser = await em.findOne(AdminUser, { email: normalizedEmail });
      if (existingUser) {
        existingUser.role = "admin";
        existingUser.subject = actor.subject;
      } else {
        em.persist(em.create(AdminUser, {
          id: randomUUID(),
          email: normalizedEmail,
          subject: actor.subject,
          role: "admin",
          createdAt: timestamp,
        }));
      }
      audit(em, normalizedEmail, "onboarding.completed", null, null, { subject: actor.subject }, timestamp);
      await em.flush();

      return { ...actor, email: normalizedEmail, roles: [...new Set([...actor.roles, "admin"])] };
    });
  }

  return { status, complete };
}
