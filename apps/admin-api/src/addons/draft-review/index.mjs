import { AdminDraftSchema } from "./entities.mjs";
import { AdminDraftModel } from "./models.mjs";

export const entities = [AdminDraftSchema];
export const migrations = [];
export const models = [AdminDraftModel];
export { routes } from "./routes.mjs";
export { createDraftService } from "./service.mjs";
