import fs from "node:fs";
import path from "node:path";
import { AdminUserCredentialSchema, AdminSessionSchema } from "./entities.mjs";
import { Migration20261228000100 } from "./migrations/Migration20261228000100.mjs";
import { Migration20261229000200 } from "./migrations/Migration20261229000200.mjs";
import { routes } from "./routes.mjs";
import { createAuthService } from "./service.mjs";
import * as crypto from "./crypto.mjs";

const manifestPath = path.join(import.meta.dirname, "addon.json");
export const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
export const entities = [AdminUserCredentialSchema, AdminSessionSchema];
export const migrations = [Migration20261228000100, Migration20261229000200];
export const models = [];
export { routes, createAuthService, crypto };
