import { AdminSettingSchema } from "./entities.mjs";
import { Migration20261226000100 } from "./migrations/Migration20261226000100.mjs";
import { AdminSettingModel } from "./models.mjs";

export const entities = [AdminSettingSchema];
export const migrations = [Migration20261226000100];
export const models = [AdminSettingModel];
export function routes() {
  return [];
}
