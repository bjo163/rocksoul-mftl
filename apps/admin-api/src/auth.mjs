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

export function createSsoAuthenticator(env = process.env) {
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

  return function authenticate(request) {
    if (!safeEqual(request.headers[tokenHeader], proxyToken)) {
      return { ok: false, status: 401, error: "sso_proxy_required" };
    }

    const subject = request.headers[subjectHeader];
    const email = request.headers[emailHeader];
    const groups = splitGroups(request.headers[groupsHeader]);
    if (typeof subject !== "string" || !subject.trim() || typeof email !== "string" || !email.includes("@")) {
      return { ok: false, status: 401, error: "sso_identity_incomplete" };
    }

    const roles = [...new Set(groups.map((group) => roleMap[group]).filter((role) => ["editor", "reviewer", "admin"].includes(role)))];
    if (!roles.length) return { ok: false, status: 403, error: "sso_group_not_authorized" };

    return { ok: true, actor: { subject: subject.trim(), email: email.trim().toLowerCase(), groups, roles } };
  };
}
