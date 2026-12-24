import { AdminTaskSchema } from "./entities.mjs";
import { Migration20261226000300 } from "./migrations/Migration20261226000300.mjs";
import { AdminTaskModel } from "./models.mjs";

export const entities = [AdminTaskSchema];
export const migrations = [Migration20261226000300];
export const models = [AdminTaskModel];
export function routes() {
  return [];
}
