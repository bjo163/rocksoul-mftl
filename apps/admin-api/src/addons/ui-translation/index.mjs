import { UiTranslationSchema } from "./entities.mjs";
import { Migration20261226000200 } from "./migrations/Migration20261226000200.mjs";
import { UiTranslationModel } from "./models.mjs";

export const entities = [UiTranslationSchema];
export const migrations = [Migration20261226000200];
export const models = [UiTranslationModel];
export { routes } from "./routes.mjs";
