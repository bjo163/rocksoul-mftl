import { ACCESS_BITS } from "./define.mjs";

export function canAccess(model, actor, bit) {
  if (!ACCESS_BITS.includes(bit)) throw new Error(`Unknown access bit: ${bit}`);
  if (!actor || !Array.isArray(actor.roles)) return false;
  return actor.roles.some((role) => Array.isArray(model.access?.[role]) && model.access[role].includes(bit));
}
