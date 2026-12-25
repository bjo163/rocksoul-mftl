import { randomUUID, createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { AdminDraft } from "./entities.mjs";
import { AdminServiceError } from "../base/errors.mjs";
import { audit } from "../base/audit.mjs";
import { resolveActorUid } from "../base/system-user.mjs";
import { DATASETS, DRAFT_OPERATIONS } from "../corpus-snapshot/record-schemas.mjs";
import { latestSnapshot } from "../corpus-snapshot/queries.mjs";

function createSchemaValidators(repoRoot) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  return Object.fromEntries(
    Object.entries(DATASETS).map(([kind, dataset]) => {
      const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, "schemas", dataset.schema), "utf8"));
      return [kind, ajv.compile(schema)];
    })
  );
}

function validateObject(validators, kind, objectId, payload) {
  const validate = validators[kind];
  if (!validate) throw new AdminServiceError(400, "unsupported_kind", `Unsupported data type: ${kind}`);
  if (!validate(payload)) {
    throw new AdminServiceError(422, "schema_validation_failed", `Payload failed ${DATASETS[kind].schema} validation.`, validate.errors);
  }
  const actualId = payload?.[DATASETS[kind].idField];
  if (actualId !== objectId) {
    throw new AdminServiceError(422, "object_id_mismatch", `Payload ${DATASETS[kind].idField} must match ${objectId}.`);
  }
}

function hydrate(draft) {
  return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
}

export function createDraftService({ orm, repoRoot, now = () => new Date() }) {
  const validators = createSchemaValidators(repoRoot);

  async function listDrafts({ status, kind } = {}) {
    const em = orm.em.fork();
    const drafts = await em.find(AdminDraft, { ...(status ? { status } : {}), ...(kind ? { kind } : {}) }, { orderBy: { updatedAt: "desc" } });
    return drafts.map(hydrate);
  }

  async function getDraft(id) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    return hydrate(draft);
  }

  async function createDraft(actor, input) {
    const { kind, objectId, operation, payload, baseHash = null } = input ?? {};
    if (!DATASETS[kind] || typeof objectId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(objectId.trim()) || !DRAFT_OPERATIONS.includes(operation)) {
      throw new AdminServiceError(400, "invalid_draft", "kind, a safe objectId, and a supported operation are required.");
    }
    if (operation !== "archive") validateObject(validators, kind, objectId, payload);
    const objectKey = `${kind}:${objectId}`;
    const em = orm.em.fork();
    const active = await em.findOne(AdminDraft, { objectKey, status: { $in: ["draft", "in_review", "approved"] } });
    if (active) throw new AdminServiceError(409, "active_draft_exists", `An active draft already exists for ${objectKey}.`);

    const snapshot = await latestSnapshot(em, objectKey);
    if (operation === "create" && snapshot) throw new AdminServiceError(409, "object_exists", `${objectKey} already exists; use update instead.`);
    if (operation !== "create" && !snapshot) throw new AdminServiceError(404, "object_not_found", `${objectKey} is not in the imported canonical baseline.`);
    if (operation !== "create" && baseHash !== snapshot.sha256) {
      throw new AdminServiceError(409, "base_hash_mismatch", "The canonical JSON changed. Refresh the object before creating a draft.", { currentHash: snapshot.sha256 });
    }

    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    const draft = em.create(AdminDraft, {
      id: randomUUID(),
      objectKey,
      kind,
      objectId,
      operation,
      status: "draft",
      baseHash: snapshot?.sha256 ?? null,
      payloadJson: JSON.stringify(payload ?? JSON.parse(snapshot.rawJson)),
      version: 1,
      createdBy: actor.email,
      updatedBy: actor.email,
      reviewBy: null,
      reviewNote: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      createUid: actorUid,
      createDate: timestamp,
      writeUid: actorUid,
      writeDate: timestamp,
    });
    em.persist(draft);
    audit(em, actor.email, "draft.created", objectKey, draft.id, { operation, baseHash: draft.baseHash }, timestamp, actorUid);
    await em.flush();
    return hydrate(draft);
  }

  async function updateDraft(actor, id, input) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (!["draft", "rejected"].includes(draft.status)) throw new AdminServiceError(409, "draft_locked", `Draft status ${draft.status} cannot be edited.`);
    if (input?.expectedVersion !== draft.version) throw new AdminServiceError(409, "version_conflict", "Draft has changed. Refresh before saving.", { currentVersion: draft.version });
    if (draft.operation !== "archive") validateObject(validators, draft.kind, draft.objectId, input.payload);
    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    draft.payloadJson = JSON.stringify(input.payload);
    draft.status = "draft";
    draft.reviewBy = null;
    draft.reviewNote = null;
    draft.version += 1;
    draft.updatedBy = actor.email;
    draft.updatedAt = timestamp;
    draft.writeUid = actorUid;
    draft.writeDate = timestamp;
    audit(em, actor.email, "draft.updated", draft.objectKey, draft.id, { version: draft.version }, timestamp, actorUid);
    await em.flush();
    return hydrate(draft);
  }

  async function submitDraft(actor, id) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (draft.status !== "draft") throw new AdminServiceError(409, "invalid_transition", "Only a draft can be submitted for review.");
    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    draft.status = "in_review";
    draft.version += 1;
    draft.updatedBy = actor.email;
    draft.updatedAt = timestamp;
    draft.writeUid = actorUid;
    draft.writeDate = timestamp;
    audit(em, actor.email, "draft.submitted", draft.objectKey, draft.id, { version: draft.version }, timestamp, actorUid);
    await em.flush();
    return hydrate(draft);
  }

  async function reviewDraft(actor, id, { decision, note } = {}) {
    if (!actor.roles.some((role) => ["reviewer", "admin"].includes(role))) throw new AdminServiceError(403, "review_forbidden", "A reviewer or admin role is required.");
    if (!["approved", "rejected"].includes(decision)) throw new AdminServiceError(400, "invalid_decision", "decision must be approved or rejected.");
    if (decision === "rejected" && !String(note ?? "").trim()) throw new AdminServiceError(400, "review_note_required", "A note is required when rejecting a draft.");

    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (draft.status !== "in_review") throw new AdminServiceError(409, "invalid_transition", "Only a submitted draft can be reviewed.");
    if (draft.operation !== "archive") validateObject(validators, draft.kind, draft.objectId, JSON.parse(draft.payloadJson));

    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    draft.status = decision;
    draft.reviewBy = actor.email;
    draft.reviewNote = String(note ?? "").trim() || null;
    draft.updatedBy = actor.email;
    draft.updatedAt = timestamp;
    draft.writeUid = actorUid;
    draft.writeDate = timestamp;
    draft.version += 1;
    audit(em, actor.email, `draft.${decision}`, draft.objectKey, draft.id, { note: draft.reviewNote, version: draft.version }, timestamp, actorUid);
    await em.flush();
    return hydrate(draft);
  }

  async function cancelDraft(actor, id) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (!["draft", "rejected"].includes(draft.status)) throw new AdminServiceError(409, "draft_locked", "Only draft or rejected items can be cancelled.");
    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    draft.status = "cancelled";
    draft.version += 1;
    draft.updatedBy = actor.email;
    draft.updatedAt = timestamp;
    draft.writeUid = actorUid;
    draft.writeDate = timestamp;
    audit(em, actor.email, "draft.cancelled", draft.objectKey, draft.id, { version: draft.version }, timestamp, actorUid);
    await em.flush();
    return hydrate(draft);
  }

  return { listDrafts, getDraft, createDraft, updateDraft, submitDraft, reviewDraft, cancelDraft };
}
