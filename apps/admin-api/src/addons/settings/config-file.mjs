import fs from "node:fs";
import path from "node:path";
import { AdminServiceError } from "../base/errors.mjs";
import { repoRoot as defaultRepoRoot } from "../../orm.mjs";

export const DEFAULT_CONFIG = Object.freeze({
  schemaVersion: "mftl.config.v1",
  system: {
    name: "MFTL Canonical Story Observatory",
    environment: "development",
    domain: "STORY",
    maintenanceMode: false,
  },
  security: {
    allowSelfRegistration: true,
    defaultUserRole: "editor",
    passwordMinLength: 8,
    sessionTtlHours: 24,
    tokenHeader: "x-mftl-proxy-token",
  },
  localization: {
    defaultLocale: "id",
    supportedLocales: ["id", "en"],
    fallbackLocale: "id",
  },
  branding: {
    appName: "MFTL Admin & Observatory",
    tagline: "Living Archive & Scholarly Observatory for the MFTL Tradition",
    theme: "auto",
    primaryColor: "#6366f1",
  },
  api: {
    maxBodyBytes: 1048576,
    corsOrigins: ["http://localhost:5173", "http://127.0.0.1:5173"],
    rateLimitPerMinute: 120,
  },
});

function getConfigFilePath(repoRoot) {
  const root = repoRoot || defaultRepoRoot;
  return path.join(root, "config", "mftl.config.json");
}

export function getDefaultConfig() {
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

export function validateConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new AdminServiceError(400, "invalid_config", "Configuration must be a non-null object.");
  }

  const errors = [];

  if (typeof config.schemaVersion !== "string" || !config.schemaVersion.trim()) {
    errors.push("schemaVersion must be a non-empty string");
  }

  // system
  if (!config.system || typeof config.system !== "object" || Array.isArray(config.system)) {
    errors.push("system must be an object");
  } else {
    if (typeof config.system.name !== "string") errors.push("system.name must be a string");
    if (typeof config.system.environment !== "string") errors.push("system.environment must be a string");
    if (typeof config.system.domain !== "string") errors.push("system.domain must be a string");
    if (typeof config.system.maintenanceMode !== "boolean") errors.push("system.maintenanceMode must be a boolean");
  }

  // security
  if (!config.security || typeof config.security !== "object" || Array.isArray(config.security)) {
    errors.push("security must be an object");
  } else {
    if (typeof config.security.allowSelfRegistration !== "boolean") errors.push("security.allowSelfRegistration must be a boolean");
    if (typeof config.security.defaultUserRole !== "string") errors.push("security.defaultUserRole must be a string");
    if (
      typeof config.security.passwordMinLength !== "number" ||
      !Number.isInteger(config.security.passwordMinLength) ||
      config.security.passwordMinLength < 1
    ) {
      errors.push("security.passwordMinLength must be an integer >= 1");
    }
    if (typeof config.security.sessionTtlHours !== "number" || config.security.sessionTtlHours <= 0) {
      errors.push("security.sessionTtlHours must be a positive number");
    }
    if (typeof config.security.tokenHeader !== "string") errors.push("security.tokenHeader must be a string");
  }

  // localization
  if (!config.localization || typeof config.localization !== "object" || Array.isArray(config.localization)) {
    errors.push("localization must be an object");
  } else {
    if (typeof config.localization.defaultLocale !== "string") errors.push("localization.defaultLocale must be a string");
    if (
      !Array.isArray(config.localization.supportedLocales) ||
      config.localization.supportedLocales.length === 0 ||
      config.localization.supportedLocales.some((l) => typeof l !== "string" || !l.trim())
    ) {
      errors.push("localization.supportedLocales must be a non-empty array of strings");
    }
    if (typeof config.localization.fallbackLocale !== "string") errors.push("localization.fallbackLocale must be a string");
  }

  // branding
  if (!config.branding || typeof config.branding !== "object" || Array.isArray(config.branding)) {
    errors.push("branding must be an object");
  } else {
    if (typeof config.branding.appName !== "string") errors.push("branding.appName must be a string");
    if (typeof config.branding.tagline !== "string") errors.push("branding.tagline must be a string");
    if (typeof config.branding.theme !== "string") errors.push("branding.theme must be a string");
    if (typeof config.branding.primaryColor !== "string") errors.push("branding.primaryColor must be a string");
  }

  // api
  if (!config.api || typeof config.api !== "object" || Array.isArray(config.api)) {
    errors.push("api must be an object");
  } else {
    if (
      typeof config.api.maxBodyBytes !== "number" ||
      !Number.isInteger(config.api.maxBodyBytes) ||
      config.api.maxBodyBytes <= 0
    ) {
      errors.push("api.maxBodyBytes must be a positive integer");
    }
    if (
      !Array.isArray(config.api.corsOrigins) ||
      config.api.corsOrigins.some((o) => typeof o !== "string")
    ) {
      errors.push("api.corsOrigins must be an array of strings");
    }
    if (
      typeof config.api.rateLimitPerMinute !== "number" ||
      !Number.isInteger(config.api.rateLimitPerMinute) ||
      config.api.rateLimitPerMinute <= 0
    ) {
      errors.push("api.rateLimitPerMinute must be a positive integer");
    }
  }

  if (errors.length > 0) {
    throw new AdminServiceError(400, "invalid_config", `Configuration validation failed: ${errors.join("; ")}`, errors);
  }

  return true;
}

export function readConfigFile(repoRoot) {
  const filePath = getConfigFilePath(repoRoot);
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const def = getDefaultConfig();
    fs.writeFileSync(filePath, JSON.stringify(def, null, 2) + "\n", "utf8");
    return def;
  }
  const content = fs.readFileSync(filePath, "utf8");
  try {
    return JSON.parse(content);
  } catch (err) {
    throw new AdminServiceError(500, "invalid_config_file", `Failed to parse config file: ${err.message}`);
  }
}

export function writeConfigFile(repoRoot, newConfig, actor = null) {
  validateConfig(newConfig);
  const filePath = getConfigFilePath(repoRoot);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(newConfig, null, 2) + "\n", "utf8");
  return { ok: true, config: newConfig };
}

export function resetConfigFile(repoRoot, actor = null) {
  const def = getDefaultConfig();
  const filePath = getConfigFilePath(repoRoot);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(def, null, 2) + "\n", "utf8");
  return { ok: true, config: def };
}
