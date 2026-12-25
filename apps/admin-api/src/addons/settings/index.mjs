import fs from "node:fs";
import { AdminSettingSchema } from "./entities.mjs";
import { Migration20261226000100 } from "./migrations/Migration20261226000100.mjs";
import { AdminSettingModel } from "./models.mjs";

export const manifest = JSON.parse(
  fs.readFileSync(new URL("./addon.json", import.meta.url), "utf8")
);
export const entities = [AdminSettingSchema];
export const migrations = [Migration20261226000100];
export const models = [AdminSettingModel];
export { routes } from "./routes.mjs";
export {
  DEFAULT_CONFIG,
  getDefaultConfig,
  readConfigFile,
  writeConfigFile,
  resetConfigFile,
  validateConfig,
} from "./config-file.mjs";

