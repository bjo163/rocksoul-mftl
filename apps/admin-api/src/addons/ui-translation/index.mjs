import { UiTranslationSchema } from "./entities.mjs";
import { Migration20261226000200 } from "./migrations/Migration20261226000200.mjs";
import { Migration20261227000100 } from "./migrations/Migration20261227000100.mjs";
import { Migration20261229000500 } from "./migrations/Migration20261229000500.mjs";
import { UiTranslationModel } from "./models.mjs";

export const entities = [UiTranslationSchema];
export const migrations = [Migration20261226000200, Migration20261227000100, Migration20261229000500];
export const models = [UiTranslationModel];
export { routes } from "./routes.mjs";
