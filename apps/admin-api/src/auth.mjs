import { timingSafeEqual } from "node:crypto";

function safeEqual(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string") return false;
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function splitGroups(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((item) => typeof item === "string");
  } catch {}
  return value.split(",").map((group) => group.trim()).filter(Boolean);
}

/**
 * Authentication only: validates the trusted SSO proxy token and identity headers,
 * then resolves roles from the group map plus any persisted admin user.
 * Authorization happens per route via the addon guards.
 */
export function createSsoAuthenticator(env = process.env, options = {}) {
  const { resolveRoles = async () => [] } = options;
  const proxyToken = env.MFTL_SSO_PROXY_TOKEN;
  if (!proxyToken) throw new Error("MFTL_SSO_PROXY_TOKEN is required; admin API refuses to start without a trusted SSO proxy.");

  const tokenHeader = (env.MFTL_SSO_PROXY_TOKEN_HEADER || "x-mftl-proxy-token").toLowerCase();
  const subjectHeader = (env.MFTL_SSO_IDENTITY_HEADER || "x-mftl-auth-user").toLowerCase();
  const emailHeader = (env.MFTL_SSO_EMAIL_HEADER || "x-mftl-auth-email").toLowerCase();
  const groupsHeader = (env.MFTL_SSO_GROUPS_HEADER || "x-mftl-auth-groups").toLowerCase();
  let roleMap;
  try {
    roleMap = JSON.parse(env.MFTL_SSO_ROLE_MAP || "{}");
  } catch {
    throw new Error("MFTL_SSO_ROLE_MAP must be valid JSON.");
  }
  if (!roleMap || typeof roleMap !== "object" || Array.isArray(roleMap)) {
    throw new Error("MFTL_SSO_ROLE_MAP must be a JSON object of group name to role.");
  }

  return async function authenticate(request) {
    if (!safeEqual(request.headers[tokenHeader], proxyToken)) {
      return { ok: false, status: 401, error: "sso_proxy_required" };
    }

    const subject = request.headers[subjectHeader];
    const email = request.headers[emailHeader];
    const groups = splitGroups(request.headers[groupsHeader]);
    if (typeof subject !== "string" || !subject.trim() || typeof email !== "string" || !email.includes("@")) {
      return { ok: false, status: 401, error: "sso_identity_incomplete" };
    }

    const normalizedEmail = email.trim().toLowerCase();
    const groupRoles = groups
      .map((group) => roleMap[group])
      .filter((role) => ["editor", "reviewer", "admin"].includes(role));
    let persistentRoles = [];
    try {
      persistentRoles = await resolveRoles(normalizedEmail);
    } catch {
      persistentRoles = [];
    }

    const roles = [...new Set([...groupRoles, ...persistentRoles])];
    return {
      ok: true,
      actor: { subject: subject.trim(), email: normalizedEmail, groups, roles },
    };
  };
}
