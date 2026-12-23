import { randomUUID, createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { AdminAuditEvent, AdminDraft, CanonicalSnapshot } from "../entities.mjs";
import { DATASETS, DRAFT_OPERATIONS } from "../record-schemas.mjs";

export class AdminServiceError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = "AdminServiceError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function hashText(value) {
  return createHash("sha256").update(value).digest("hex");
}

function objectIdFor(kind, payload) {
  const dataset = DATASETS[kind];
  return dataset ? payload?.[dataset.idField] : undefined;
}

function relativeFile(kind, objectId) {
  const dataset = DATASETS[kind];
  if (!dataset) throw new AdminServiceError(400, "unsupported_kind", `Unsupported data type: ${kind}`);
  return `data/${dataset.directory}/${objectId}.json`;
}

function createSchemaValidators(repoRoot) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  return Object.fromEntries(Object.entries(DATASETS).map(([kind, dataset]) => {
    const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, "schemas", dataset.schema), "utf8"));
    return [kind, ajv.compile(schema)];
  }));
}

function validateObject(validators, kind, objectId, payload) {
  const validate = validators[kind];
  if (!validate) throw new AdminServiceError(400, "unsupported_kind", `Unsupported data type: ${kind}`);
  if (!validate(payload)) {
    throw new AdminServiceError(422, "schema_validation_failed", `Payload failed ${DATASETS[kind].schema} validation.`, validate.errors);
  }
  const actualId = objectIdFor(kind, payload);
  if (actualId !== objectId) {
    throw new AdminServiceError(422, "object_id_mismatch", `Payload ${DATASETS[kind].idField} must match ${objectId}.`);
  }
}

function audit(em, actor, action, objectKey, draftId, detail, now) {
  em.persist(em.create(AdminAuditEvent, {
    id: randomUUID(),
    actor,
    action,
    objectKey: objectKey ?? null,
    draftId: draftId ?? null,
    detailJson: JSON.stringify(detail ?? {}),
    occurredAt: now,
  }));
}

async function latestSnapshot(em, objectKey) {
  return em.findOne(CanonicalSnapshot, { objectKey }, { orderBy: { importedAt: "desc", id: "desc" } });
}

export function createAdminService({ orm, repoRoot, now = () => new Date() }) {
  const validators = createSchemaValidators(repoRoot);

  async function listObjects({ kind, search = "" } = {}) {
    const em = orm.em.fork();
    const where = kind ? { kind } : {};
    const snapshots = await em.find(CanonicalSnapshot, where, { orderBy: { importedAt: "desc" } });
    const latestByKey = new Map();
    for (const snapshot of snapshots) if (!latestByKey.has(snapshot.objectKey)) latestByKey.set(snapshot.objectKey, snapshot);
    const needle = String(search).trim().toLowerCase();
    return [...latestByKey.values()]
      .filter((snapshot) => !needle || `${snapshot.objectId} ${snapshot.kind} ${snapshot.sourcePath}`.toLowerCase().includes(needle))
      .map((snapshot) => ({
        kind: snapshot.kind,
        objectId: snapshot.objectId,
        sourcePath: snapshot.sourcePath,
        sha256: snapshot.sha256,
        payload: JSON.parse(snapshot.rawJson),
      }));
  }

  async function listDrafts({ status, kind } = {}) {
    const em = orm.em.fork();
    const where = { ...(status ? { status } : {}), ...(kind ? { kind } : {}) };
    const drafts = await em.find(AdminDraft, where, { orderBy: { updatedAt: "desc" } });
    return drafts.map((draft) => ({ ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined }));
  }

  async function getDraft(id) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
  }

  async function createDraft(actor, input) {
    const { kind, objectId, operation, payload, baseHash = null } = input ?? {};
    if (!DATASETS[kind] || typeof objectId !== "string" || !objectId.trim() || !DRAFT_OPERATIONS.includes(operation)) {
      throw new AdminServiceError(400, "invalid_draft", "kind, objectId, and a supported operation are required.");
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
    });
    em.persist(draft);
    audit(em, actor.email, "draft.created", objectKey, draft.id, { operation, baseHash: draft.baseHash }, timestamp);
    await em.flush();
    return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
  }

  async function updateDraft(actor, id, input) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (!["draft", "rejected"].includes(draft.status)) throw new AdminServiceError(409, "draft_locked", `Draft status ${draft.status} cannot be edited.`);
    if (input?.expectedVersion !== draft.version) throw new AdminServiceError(409, "version_conflict", "Draft has changed. Refresh before saving.", { currentVersion: draft.version });
    validateObject(validators, draft.kind, draft.objectId, input.payload);
    draft.payloadJson = JSON.stringify(input.payload);
    draft.status = "draft";
    draft.reviewBy = null;
    draft.reviewNote = null;
    draft.version += 1;
    draft.updatedBy = actor.email;
    draft.updatedAt = now();
    audit(em, actor.email, "draft.updated", draft.objectKey, draft.id, { version: draft.version }, draft.updatedAt);
    await em.flush();
    return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
  }

  async function submitDraft(actor, id) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (draft.status !== "draft") throw new AdminServiceError(409, "invalid_transition", "Only a draft can be submitted for review.");
    draft.status = "in_review";
    draft.version += 1;
    draft.updatedBy = actor.email;
    draft.updatedAt = now();
    audit(em, actor.email, "draft.submitted", draft.objectKey, draft.id, { version: draft.version }, draft.updatedAt);
    await em.flush();
    return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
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

    draft.status = decision;
    draft.reviewBy = actor.email;
    draft.reviewNote = String(note ?? "").trim() || null;
    draft.updatedBy = actor.email;
    draft.updatedAt = now();
    draft.version += 1;
    audit(em, actor.email, `draft.${decision}`, draft.objectKey, draft.id, { note: draft.reviewNote, version: draft.version }, draft.updatedAt);
    await em.flush();
    return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
  }

  async function cancelDraft(actor, id) {
    const em = orm.em.fork();
    const draft = await em.findOne(AdminDraft, { id });
    if (!draft) throw new AdminServiceError(404, "draft_not_found", "Draft not found.");
    if (!["draft", "rejected"].includes(draft.status)) throw new AdminServiceError(409, "draft_locked", "Only draft or rejected items can be cancelled.");
    draft.status = "cancelled";
    draft.version += 1;
    draft.updatedBy = actor.email;
    draft.updatedAt = now();
    audit(em, actor.email, "draft.cancelled", draft.objectKey, draft.id, { version: draft.version }, draft.updatedAt);
    await em.flush();
    return { ...draft, payload: JSON.parse(draft.payloadJson), payloadJson: undefined };
  }

  async function exportApproved(actor) {
    const em = orm.em.fork();
    const drafts = await em.find(AdminDraft, { status: "approved" }, { orderBy: { updatedAt: "asc" } });
    const files = [];
    const archiveProposals = [];
    for (const draft of drafts) {
      const snapshot = await latestSnapshot(em, draft.objectKey);
      if (draft.operation === "create" && snapshot) throw new AdminServiceError(409, "export_conflict", `${draft.objectKey} appeared in canonical JSON after this draft was created.`);
      if (draft.operation !== "create" && (!snapshot || snapshot.sha256 !== draft.baseHash)) {
        throw new AdminServiceError(409, "export_conflict", `${draft.objectKey} changed in canonical JSON after this draft was created.`, { currentHash: snapshot?.sha256 ?? null, baseHash: draft.baseHash });
      }
      if (draft.operation === "archive") {
        archiveProposals.push({ kind: draft.kind, objectId: draft.objectId, sourcePath: relativeFile(draft.kind, draft.objectId), note: draft.reviewNote, draftId: draft.id });
      } else {
        files.push({ kind: draft.kind, objectId: draft.objectId, path: relativeFile(draft.kind, draft.objectId), payload: JSON.parse(draft.payloadJson), baseHash: draft.baseHash, operation: draft.operation });
      }
    }
    const output = { format: "mftl-admin-json-export.v1", generatedAt: now().toISOString(), generatedBy: actor.email, files, archiveProposals };
    audit(em, actor.email, "export.generated", null, null, { draftIds: drafts.map((draft) => draft.id), fileCount: files.length, archiveProposalCount: archiveProposals.length }, now());
    await em.flush();
    return output;
  }

  async function listAudit(limit = 100) {
    const em = orm.em.fork();
    const events = await em.find(AdminAuditEvent, {}, { orderBy: { occurredAt: "desc" }, limit: Math.min(Math.max(Number(limit) || 100, 1), 500) });
    return events.map((event) => ({ ...event, detail: JSON.parse(event.detailJson), detailJson: undefined }));
  }

  return { listObjects, listDrafts, getDraft, createDraft, updateDraft, submitDraft, reviewDraft, cancelDraft, exportApproved, listAudit };
}
