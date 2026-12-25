import { randomUUID } from "node:crypto";
import { AdminServiceError } from "../addons/base/errors.mjs";
import { audit } from "../addons/base/audit.mjs";
import { resolveActorUid } from "../addons/base/system-user.mjs";
import { canAccess } from "./access.mjs";
import { coerceFieldValue, coerceQueryValue, validateRecord } from "./validate.mjs";

const RESERVED_QUERY = new Set(["q", "sort", "limit", "offset"]);
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function propOf(model, key) {
  return model.fields[key]?.prop ?? key;
}

function serialize(model, entity) {
  const out = {};
  for (const [key, field] of Object.entries(model.fields)) {
    let value = entity[propOf(model, key)];
    if (value === undefined) value = null;
    if (field.type === "json" && typeof value === "string") {
      try {
        value = JSON.parse(value);
      } catch {
        value = null;
      }
    }
    if (value instanceof Date) value = value.toISOString();
    out[key] = value;
  }
  return out;
}

function toEntityData(model, data) {
  const entityData = {};
  for (const [key, field] of Object.entries(model.fields)) {
    if (key in data) {
      const prop = propOf(model, key);
      let val = data[key];
      if (field.type === "json" && val !== null && typeof val === "object") {
        val = JSON.stringify(val);
      } else if (field.type === "datetime" && typeof val === "string") {
        val = new Date(val);
      }
      entityData[prop] = val;
    }
  }
  return entityData;
}

function normalizeFields(model, data) {
  const out = { ...data };
  for (const [key, field] of Object.entries(model.fields)) {
    if (key in out && typeof field.normalize === "function" && out[key] !== undefined && out[key] !== null) {
      out[key] = field.normalize(out[key]);
    }
  }
  return out;
}

function splitInput(model, input, { forUpdate = false } = {}) {
  const unknown = Object.keys(input).filter((key) => !(key in model.fields));
  if (unknown.length) throw new AdminServiceError(422, "unknown_field", `Unknown field(s): ${unknown.join(", ")}`);
  const readonly = Object.keys(input).filter((key) => model.fields[key].readonly);
  if (readonly.length) throw new AdminServiceError(422, "readonly_field", `Readonly field(s): ${readonly.join(", ")}`);
  if (forUpdate && "expectedVersion" in input) delete input.expectedVersion;
  return input;
}

export function createModelCrud({ orm, registry, now = () => new Date() }) {
  const byName = new Map(registry.models.map((model) => [model.name, model]));

  function requireModel(name) {
    const model = byName.get(name);
    if (!model) throw new AdminServiceError(404, "model_not_found", `Unknown model: ${name}`);
    return model;
  }

  function requireBit(model, actor, bit) {
    if (model.readOnly && bit !== "read") throw new AdminServiceError(403, "model_read_only", `${model.label} is read-only.`);
    if (!canAccess(model, actor, bit)) throw new AdminServiceError(403, "model_forbidden", `Your role cannot ${bit} ${model.label}.`);
  }

  async function assertUnique(em, model, data, excludeId = null) {
    const checks = [
      ...Object.entries(model.fields).filter(([, field]) => field.unique).map(([key]) => [key]),
      ...(model.uniqueGroups ?? []),
    ];
    for (const group of checks) {
      const where = {};
      let complete = true;
      for (const key of group) {
        const value = data[key];
        if (value === undefined || value === null) {
          complete = false;
          break;
        }
        where[propOf(model, key)] = value;
      }
      if (!complete) continue;
      if (excludeId) where[propOf(model, "id")] = { $ne: excludeId };
      const clash = await em.findOne(model.entity, where);
      if (clash) throw new AdminServiceError(409, "unique_violation", `${model.label} already exists for ${group.join(" + ")}.`, { fields: group });
    }
  }

  async function assertReferences(model, data) {
    for (const [key, field] of Object.entries(model.fields)) {
      if (field.type !== "m2o") continue;
      const value = data[key];
      if (value === undefined || value === null) continue;
      const target = byName.get(field.ref);
      if (!target) throw new AdminServiceError(500, "model_ref_broken", `Field ${key} references unknown model ${field.ref}.`);
      const found = await orm.em.fork().findOne(target.entity, { [propOf(target, "id")]: value });
      if (!found) throw new AdminServiceError(422, "m2o_not_found", `Field ${key}: record ${value} not found in ${field.ref}.`, { field: key, ref: field.ref });
    }
  }

  async function validateIncoming(model, data, { excludeId = null, partial = false } = {}) {
    const errors = validateRecord(model, data, { partial });
    if (errors.length) {
      throw new AdminServiceError(422, "validation_failed", `Validation failed on ${model.label}.`, errors);
    }
    await assertUnique(orm.em.fork(), model, data, excludeId);
    await assertReferences(model, data);
  }

  function applyAutoFields(model, actor, actorUid, data, { isCreate }) {
    const timestamp = now();
    if (isCreate) {
      for (const [key, field] of Object.entries(model.fields)) {
        if (field.default !== undefined && data[key] === undefined) {
          data[key] = typeof field.default === "function" ? field.default() : field.default;
        }
      }
      if (model.fields.createdAt && data.createdAt === undefined) data.createdAt = timestamp;
      if (model.fields.createdBy && data.createdBy === undefined) data.createdBy = actor.email;
      if (model.fields.createUid && data.createUid === undefined) data.createUid = actorUid;
      if (model.fields.createDate && data.createDate === undefined) data.createDate = timestamp;
      if (model.fields.id && data.id === undefined) data.id = randomUUID();
    }
    if (model.fields.updatedAt && data.updatedAt === undefined) data.updatedAt = timestamp;
    if (model.fields.updatedBy && data.updatedBy === undefined) data.updatedBy = actor.email;
    if (model.fields.writeUid) data.writeUid = actorUid;
    if (model.fields.writeDate) data.writeDate = timestamp;
  }

  function listModels(actor) {
    return registry.models
      .filter((model) => canAccess(model, actor, "read"))
      .map((model) => ({
        name: model.name,
        label: model.label,
        description: model.description ?? null,
        readOnly: Boolean(model.readOnly),
        optimisticLock: Boolean(model.optimisticLock),
        fields: model.fields,
        access: model.access,
        canRead: true,
      }));
  }

  function metadata(modelName, actor) {
    const model = requireModel(modelName);
    if (actor) requireBit(model, actor, "read");
    return {
      name: model.name,
      label: model.label,
      description: model.description ?? null,
      readOnly: Boolean(model.readOnly),
      optimisticLock: Boolean(model.optimisticLock),
      fields: model.fields,
      access: model.access,
    };
  }

  async function list(modelName, actor, query) {
    const model = requireModel(modelName);
    requireBit(model, actor, "read");
    const em = orm.em.fork();

    const where = {};
    for (const [key, raw] of query.entries()) {
      if (RESERVED_QUERY.has(key)) continue;
      const field = model.fields[key];
      if (!field) throw new AdminServiceError(400, "unknown_field", `Unknown filter field: ${key}`);
      const coerced = coerceQueryValue(field, raw);
      if (!coerced.ok) throw new AdminServiceError(400, "invalid_filter", `${key} ${coerced.message}`);
      where[propOf(model, key)] = coerced.value;
    }

    const text = String(query.get("q") ?? "").trim().toLowerCase();
    let whereClause = where;
    if (text) {
      const textKeys = Object.entries(model.fields)
        .filter(([, field]) => ["string", "text", "selection"].includes(field.type))
        .map(([key]) => propOf(model, key));
      const search = textKeys.length ? { $or: textKeys.map((key) => ({ [key]: { $like: `%${text}%` } })) } : null;
      whereClause = search ? (Object.keys(where).length ? { $and: [where, search] } : search) : where;
    }

    const limit = Math.min(Math.max(Number(query.get("limit")) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const offset = Math.max(Number(query.get("offset")) || 0, 0);
    const sortSpec = String(query.get("sort") ?? "").split(":");
    const sortKey = sortSpec[0] || (model.fields.updatedAt ? "updatedAt" : "id");
    const sortField = model.fields[sortKey];
    if (!sortField || sortField.type === "json") throw new AdminServiceError(400, "invalid_sort", `Cannot sort by ${sortKey}`);
    const direction = sortSpec[1] === "asc" ? "asc" : "desc";

    const [total, records] = await Promise.all([
      em.count(model.entity, whereClause),
      em.find(model.entity, whereClause, { orderBy: { [propOf(model, sortKey)]: direction }, limit, offset }),
    ]);
    return { data: records.map((record) => serialize(model, record)), total, limit, offset };
  }

  async function get(modelName, actor, id) {
    const model = requireModel(modelName);
    requireBit(model, actor, "read");
    const record = await orm.em.fork().findOne(model.entity, { [propOf(model, "id")]: id });
    if (!record) throw new AdminServiceError(404, "record_not_found", `${model.label} ${id} not found.`);
    return serialize(model, record);
  }

  async function create(modelName, actor, input) {
    const model = requireModel(modelName);
    requireBit(model, actor, "create");
    const em = orm.em.fork();
    const actorUid = await resolveActorUid(em, actor);
    const data = normalizeFields(model, splitInput(model, { ...(input ?? {}) }));
    applyAutoFields(model, actor, actorUid, data, { isCreate: true });
    await validateIncoming(model, data);

    const entityData = toEntityData(model, data);
    const record = em.create(model.entity, entityData);
    em.persist(record);
    const plain = serialize(model, record);
    audit(em, actor.email, "model.create", `${model.name}:${plain.id}`, null, {
      model: model.name,
      createUid: actorUid,
      changes: Object.fromEntries(Object.entries(plain).map(([field, value]) => [field, { from: null, to: value }])),
    }, now(), actorUid);
    await em.flush();
    return plain;
  }

  async function update(modelName, actor, id, input) {
    const model = requireModel(modelName);
    requireBit(model, actor, "write");
    const em = orm.em.fork();
    const record = await em.findOne(model.entity, { [propOf(model, "id")]: id });
    if (!record) throw new AdminServiceError(404, "record_not_found", `${model.label} ${id} not found.`);
    const current = serialize(model, record);

    const payload = { ...(input ?? {}) };
    const expectedVersion = payload.expectedVersion;
    delete payload.expectedVersion;
    if (model.optimisticLock) {
      if (expectedVersion === undefined) throw new AdminServiceError(400, "expected_version_required", "expectedVersion is required for this model.");
      if (expectedVersion !== current.version) {
        throw new AdminServiceError(409, "version_conflict", "Record has changed. Refresh before saving.", { currentVersion: current.version });
      }
    }

    const incoming = normalizeFields(model, splitInput(model, payload, { forUpdate: true }));
    if (Object.keys(incoming).length === 0) throw new AdminServiceError(400, "empty_update", "No writable fields provided.");

    if (typeof model.canUpdate === "function" && model.canUpdate(current, incoming, actor) === false) {
      throw new AdminServiceError(403, "update_forbidden", `Update refused by ${model.label} policy.`);
    }

    const merged = { ...current, ...incoming };
    await validateIncoming(model, merged, { excludeId: id });

    const changes = {};
    for (const [key, raw] of Object.entries(incoming)) {
      const field = model.fields[key];
      const coerced = coerceFieldValue(field, raw);
      const value = coerced.ok ? coerced.value : raw;
      const prop = propOf(model, key);
      const before = current[key];
      const after = field.type === "datetime" && value instanceof Date ? value.toISOString() : value;
      if (JSON.stringify(before) !== JSON.stringify(after)) changes[key] = { from: before, to: after };
      if (field.type === "json" && value !== null) record[prop] = JSON.stringify(value);
      else record[prop] = value;
    }

    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    if (model.fields.updatedAt) record[propOf(model, "updatedAt")] = timestamp;
    if (model.fields.updatedBy) record[propOf(model, "updatedBy")] = actor.email;
    if (model.fields.writeUid) record[propOf(model, "writeUid")] = actorUid;
    if (model.fields.writeDate) record[propOf(model, "writeDate")] = timestamp;
    if (model.optimisticLock) record[propOf(model, "version")] = current.version + 1;
    if (Object.keys(changes).length) {
      audit(em, actor.email, "model.update", `${model.name}:${id}`, null, { model: model.name, writeUid: actorUid, changes }, timestamp, actorUid);
    }
    await em.flush();
    return serialize(model, record);
  }

  async function unlink(modelName, actor, id) {
    const model = requireModel(modelName);
    requireBit(model, actor, "unlink");
    const em = orm.em.fork();
    const record = await em.findOne(model.entity, { [propOf(model, "id")]: id });
    if (!record) throw new AdminServiceError(404, "record_not_found", `${model.label} ${id} not found.`);
    const plain = serialize(model, record);
    if (typeof model.canUnlink === "function" && model.canUnlink(plain, actor) === false) {
      throw new AdminServiceError(403, "unlink_forbidden", `Unlink refused by ${model.label} policy.`);
    }
    const actorUid = await resolveActorUid(em, actor);
    em.remove(record);
    audit(em, actor.email, "model.unlink", `${model.name}:${id}`, null, { model: model.name, writeUid: actorUid, record: plain }, now(), actorUid);
    await em.flush();
    return { id, unlinked: true };
  }

  return { listModels, metadata, list, get, create, update, unlink };
}
