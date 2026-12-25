import { randomUUID, timingSafeEqual } from "node:crypto";
import { AdminUser } from "../base/entities.mjs";
import { AdminServiceError } from "../base/errors.mjs";
import { audit } from "../base/audit.mjs";
import { SYSTEM_BOT_ID } from "../base/system-user.mjs";
import { AdminUserCredential, AdminSession } from "./entities.mjs";
import { hashPassword, verifyPassword, generateToken } from "./crypto.mjs";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeTokenEqual(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string" || !actual || !expected) return false;
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function parseDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function createAuthService({ orm, env = process.env, now = () => new Date(), sessionTtlHours = 24 } = {}) {
  if (!orm) throw new Error("createAuthService requires an ORM instance.");

  async function resolveUser(em, identifier) {
    if (!identifier) return null;
    let user = await em.findOne(AdminUser, { id: identifier });
    if (!user && typeof identifier === "string" && identifier.includes("@")) {
      user = await em.findOne(AdminUser, { email: identifier.trim().toLowerCase() });
    }
    return user;
  }

  async function register({ email, password, name }) {
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      throw new AdminServiceError(400, "invalid_email", "A valid email address is required.");
    }
    if (typeof password !== "string" || password.length < 8) {
      throw new AdminServiceError(400, "weak_password", "Password must be at least 8 characters long.");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const timestamp = now();

    return orm.em.transactional(async (em) => {
      const existingUser = await em.findOne(AdminUser, { email: normalizedEmail });
      if (existingUser) {
        throw new AdminServiceError(409, "email_already_exists", "An account with this email already exists.");
      }

      const humanCount = await em.count(AdminUser, { isBot: false });
      const role = humanCount === 0 ? "admin" : "editor";
      const subject = typeof name === "string" && name.trim() ? name.trim() : normalizedEmail;

      const userId = randomUUID();
      const user = em.create(AdminUser, {
        id: userId,
        email: normalizedEmail,
        subject,
        role,
        isBot: false,
        active: true,
        createdAt: timestamp,
        createUid: userId,
        createDate: timestamp,
        writeUid: userId,
        writeDate: timestamp,
      });
      em.persist(user);

      const { hash, salt } = hashPassword(password);
      const credential = em.create(AdminUserCredential, {
        id: randomUUID(),
        userId: user.id,
        passwordHash: hash,
        salt,
        resetToken: null,
        resetTokenExpiresAt: null,
        lastLoginAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
        createUid: user.id,
        createDate: timestamp,
        writeUid: user.id,
        writeDate: timestamp,
      });
      em.persist(credential);

      const token = generateToken(32);
      const expiresAt = new Date(timestamp.getTime() + sessionTtlHours * 3600 * 1000);
      const session = em.create(AdminSession, {
        id: randomUUID(),
        userId: user.id,
        token,
        userAgent: null,
        expiresAt,
        createdAt: timestamp,
        createUid: user.id,
        createDate: timestamp,
        writeUid: user.id,
        writeDate: timestamp,
      });
      em.persist(session);

      audit(em, normalizedEmail, "auth.registered", null, null, { role, subject }, timestamp, user.id);
      await em.flush();

      const userObj = {
        id: user.id,
        email: user.email,
        subject: user.subject,
        role: user.role,
        createdAt: user.createdAt,
      };

      return {
        ok: true,
        user: userObj,
        token,
        expiresAt: expiresAt.toISOString(),
      };
    });
  }

  async function login({ email, password, userAgent }) {
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
      throw new AdminServiceError(401, "invalid_credentials", "Invalid email or password.");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const em = orm.em.fork();
    const user = await em.findOne(AdminUser, { email: normalizedEmail });
    if (!user) {
      throw new AdminServiceError(401, "invalid_credentials", "Invalid email or password.");
    }
    if (user.isBot) {
      throw new AdminServiceError(403, "bot_login_forbidden", "System bot user cannot sign in interactively.");
    }
    if (user.active === false) {
      throw new AdminServiceError(403, "account_inactive", "This account is deactivated.");
    }

    const credential = await em.findOne(AdminUserCredential, { userId: user.id });
    if (!credential || !verifyPassword(password, credential.salt, credential.passwordHash)) {
      throw new AdminServiceError(401, "invalid_credentials", "Invalid email or password.");
    }

    const timestamp = now();
    const token = generateToken(32);
    const expiresAt = new Date(timestamp.getTime() + sessionTtlHours * 3600 * 1000);
    const session = em.create(AdminSession, {
      id: randomUUID(),
      userId: user.id,
      token,
      userAgent: typeof userAgent === "string" ? userAgent : null,
      expiresAt,
      createdAt: timestamp,
      createUid: user.id,
      createDate: timestamp,
      writeUid: user.id,
      writeDate: timestamp,
    });
    em.persist(session);

    credential.lastLoginAt = timestamp;
    credential.updatedAt = timestamp;
    credential.writeUid = user.id;
    credential.writeDate = timestamp;

    audit(em, user.email, "auth.login", null, null, { userAgent: session.userAgent }, timestamp, user.id);
    await em.flush();

    const userObj = {
      id: user.id,
      email: user.email,
      subject: user.subject,
      role: user.role,
      createdAt: user.createdAt,
    };

    return {
      ok: true,
      user: userObj,
      token,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async function forgotPassword({ email }) {
    if (typeof email !== "string" || !email.trim()) {
      throw new AdminServiceError(400, "invalid_email", "Email is required.");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const em = orm.em.fork();
    const user = await em.findOne(AdminUser, { email: normalizedEmail });
    if (!user) {
      throw new AdminServiceError(404, "user_not_found", "No user found with this email address.");
    }
    if (user.isBot) {
      throw new AdminServiceError(403, "bot_forbidden", "System bot password cannot be reset.");
    }

    const timestamp = now();
    const resetToken = generateToken(24);
    const resetTokenExpiresAt = new Date(timestamp.getTime() + 3600 * 1000); // 1 hour

    let credential = await em.findOne(AdminUserCredential, { userId: user.id });
    if (!credential) {
      credential = em.create(AdminUserCredential, {
        id: randomUUID(),
        userId: user.id,
        passwordHash: "",
        salt: "",
        resetToken,
        resetTokenExpiresAt,
        lastLoginAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      em.persist(credential);
    } else {
      credential.resetToken = resetToken;
      credential.resetTokenExpiresAt = resetTokenExpiresAt;
      credential.updatedAt = timestamp;
    }

    audit(em, user.email, "auth.forgot_password", null, null, {}, timestamp);
    await em.flush();

    return { ok: true, resetToken };
  }

  async function resetPassword({ resetToken, newPassword }) {
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      throw new AdminServiceError(400, "weak_password", "Password must be at least 8 characters long.");
    }
    if (typeof resetToken !== "string" || !resetToken.trim()) {
      throw new AdminServiceError(400, "invalid_reset_token", "Reset token is required.");
    }

    const em = orm.em.fork();
    const timestamp = now();
    const credential = await em.findOne(AdminUserCredential, { resetToken: resetToken.trim() });
    if (
      !credential ||
      !credential.resetTokenExpiresAt ||
      parseDateMs(credential.resetTokenExpiresAt) <= timestamp.getTime()
    ) {
      throw new AdminServiceError(400, "invalid_reset_token", "Password reset token is invalid or has expired.");
    }

    const { hash, salt } = hashPassword(newPassword);
    credential.passwordHash = hash;
    credential.salt = salt;
    credential.resetToken = null;
    credential.resetTokenExpiresAt = null;
    credential.updatedAt = timestamp;

    const sessions = await em.find(AdminSession, { userId: credential.userId });
    for (const session of sessions) {
      em.remove(session);
    }

    audit(em, credential.userId, "auth.reset_password", null, null, {}, timestamp);
    await em.flush();

    return { ok: true, message: "password_reset_success" };
  }

  async function changePassword({ userId, currentPassword, newPassword }) {
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      throw new AdminServiceError(400, "weak_password", "New password must be at least 8 characters long.");
    }
    if (typeof currentPassword !== "string" || !currentPassword) {
      throw new AdminServiceError(400, "invalid_current_password", "Current password is required.");
    }

    const em = orm.em.fork();
    const user = await resolveUser(em, userId);
    const resolvedUserId = user ? user.id : userId;

    const credential = await em.findOne(AdminUserCredential, { userId: resolvedUserId });
    if (!credential || !verifyPassword(currentPassword, credential.salt, credential.passwordHash)) {
      throw new AdminServiceError(400, "invalid_current_password", "Current password does not match.");
    }

    const timestamp = now();
    const { hash, salt } = hashPassword(newPassword);
    credential.passwordHash = hash;
    credential.salt = salt;
    credential.updatedAt = timestamp;

    audit(em, resolvedUserId, "auth.password_changed", null, null, {}, timestamp);
    await em.flush();

    return { ok: true };
  }

  async function getProfile(userId) {
    const em = orm.em.fork();
    const user = await resolveUser(em, userId);
    if (!user) {
      throw new AdminServiceError(404, "user_not_found", "User not found.");
    }

    const timestamp = now();
    const sessions = await em.find(AdminSession, { userId: user.id });
    const activeSessions = sessions.filter(
      (s) => parseDateMs(s.expiresAt) > timestamp.getTime()
    ).length;

    const userObj = {
      id: user.id,
      email: user.email,
      subject: user.subject,
      role: user.role,
      createdAt: user.createdAt,
    };

    return {
      ok: true,
      id: user.id,
      email: user.email,
      subject: user.subject,
      role: user.role,
      createdAt: user.createdAt,
      activeSessions,
      user: userObj,
    };
  }

  async function updateProfile({ userId, name }) {
    if (typeof name !== "string" || !name.trim()) {
      throw new AdminServiceError(400, "invalid_name", "A valid name is required.");
    }

    const em = orm.em.fork();
    const user = await resolveUser(em, userId);
    if (!user) {
      throw new AdminServiceError(404, "user_not_found", "User not found.");
    }

    const timestamp = now();
    user.subject = name.trim();
    user.writeUid = user.id;
    user.writeDate = timestamp;
    audit(em, user.email, "auth.profile_updated", null, null, { name: name.trim() }, timestamp, user.id);
    await em.flush();

    const userObj = {
      id: user.id,
      email: user.email,
      subject: user.subject,
      role: user.role,
      createdAt: user.createdAt,
    };

    return {
      ok: true,
      id: user.id,
      email: user.email,
      subject: user.subject,
      role: user.role,
      createdAt: user.createdAt,
      user: userObj,
    };
  }

  async function logout({ token }) {
    if (typeof token === "string" && token.trim()) {
      const em = orm.em.fork();
      const session = await em.findOne(AdminSession, { token: token.trim() });
      if (session) {
        em.remove(session);
        await em.flush();
      }
    }
    return { ok: true };
  }

  async function authenticateSession(token) {
    if (typeof token !== "string" || !token.trim()) return null;

    const em = orm.em.fork();
    const timestamp = now();
    const session = await em.findOne(AdminSession, { token: token.trim() });
    if (!session) return null;

    if (parseDateMs(session.expiresAt) <= timestamp.getTime()) {
      return null;
    }

    const user = await em.findOne(AdminUser, { id: session.userId });
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      subject: user.subject,
      role: user.role,
      roles: [user.role],
    };
  }

  async function setupStatus() {
    const em = orm.em.fork();
    const existingAdmin = await em.findOne(AdminUser, { role: "admin", isBot: false });
    const botUser = await em.findOne(AdminUser, { id: SYSTEM_BOT_ID });
    return {
      ok: true,
      setupRequired: !existingAdmin,
      bootstrapTokenRequired: Boolean(env.MFTL_BOOTSTRAP_TOKEN),
      defaultUsers: {
        bot: Boolean(botUser),
        superadmin: Boolean(existingAdmin),
      },
    };
  }

  async function setupAdmin({ email, password, name, bootstrapToken, userAgent }) {
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      throw new AdminServiceError(400, "invalid_email", "A valid email address is required.");
    }
    if (typeof password !== "string" || password.length < 8) {
      throw new AdminServiceError(400, "weak_password", "Password must be at least 8 characters long.");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const timestamp = now();
    const subject = typeof name === "string" && name.trim() ? name.trim() : normalizedEmail;

    return orm.em.transactional(async (em) => {
      const existingAdmin = await em.findOne(AdminUser, { role: "admin", isBot: false });
      if (existingAdmin) {
        throw new AdminServiceError(409, "setup_already_done", "An admin already exists.");
      }

      if (env.MFTL_BOOTSTRAP_TOKEN && !safeTokenEqual(bootstrapToken, env.MFTL_BOOTSTRAP_TOKEN)) {
        throw new AdminServiceError(403, "invalid_bootstrap_token", "The bootstrap token is invalid.");
      }

      let user = await em.findOne(AdminUser, { email: normalizedEmail });
      if (user) {
        if (user.isBot) {
          throw new AdminServiceError(403, "bot_forbidden", "Cannot replace system bot user during setup.");
        }
        user.role = "admin";
        user.subject = subject;
        user.active = true;
        user.writeUid = user.id;
        user.writeDate = timestamp;
      } else {
        const userId = randomUUID();
        user = em.create(AdminUser, {
          id: userId,
          email: normalizedEmail,
          subject,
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

      const { hash, salt } = hashPassword(password);
      let credential = await em.findOne(AdminUserCredential, { userId: user.id });
      if (credential) {
        credential.passwordHash = hash;
        credential.salt = salt;
        credential.resetToken = null;
        credential.resetTokenExpiresAt = null;
        credential.lastLoginAt = timestamp;
        credential.updatedAt = timestamp;
        credential.writeUid = user.id;
        credential.writeDate = timestamp;
      } else {
        credential = em.create(AdminUserCredential, {
          id: randomUUID(),
          userId: user.id,
          passwordHash: hash,
          salt,
          resetToken: null,
          resetTokenExpiresAt: null,
          lastLoginAt: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
          createUid: user.id,
          createDate: timestamp,
          writeUid: user.id,
          writeDate: timestamp,
        });
        em.persist(credential);
      }

      const token = generateToken(32);
      const expiresAt = new Date(timestamp.getTime() + sessionTtlHours * 3600 * 1000);
      const session = em.create(AdminSession, {
        id: randomUUID(),
        userId: user.id,
        token,
        userAgent: typeof userAgent === "string" ? userAgent : null,
        expiresAt,
        createdAt: timestamp,
        createUid: user.id,
        createDate: timestamp,
        writeUid: user.id,
        writeDate: timestamp,
      });
      em.persist(session);

      audit(em, normalizedEmail, "auth.setup_admin", null, null, { role: "admin", subject }, timestamp, user.id);
      await em.flush();

      return {
        ok: true,
        user: {
          id: user.id,
          email: user.email,
          subject: user.subject,
          role: user.role,
          createdAt: user.createdAt,
        },
        token,
        expiresAt: expiresAt.toISOString(),
      };
    });
  }

  return {
    setupStatus,
    setupAdmin,
    register,
    login,
    forgotPassword,
    resetPassword,
    changePassword,
    getProfile,
    updateProfile,
    logout,
    authenticateSession,
  };
}
