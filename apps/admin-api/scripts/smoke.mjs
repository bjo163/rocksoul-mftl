import assert from "node:assert/strict";
import { createOrm, repoRoot } from "../src/orm.mjs";
import { scanBaseline, importBaseline } from "../src/services/baseline-import.mjs";
import { createAdminService, AdminServiceError } from "../src/services/admin-service.mjs";

const orm = await createOrm({ dbName: ":memory:" });
try {
  await orm.migrator.up();

  const scan = scanBaseline({ repoRoot });
  assert.equal(scan.errors.length, 0, `baseline errors: ${JSON.stringify(scan.errors)}`);
  assert.equal(scan.objects.length, 52);
  const imported = await importBaseline(orm, scan);
  assert.equal(imported.inserted, 52);

  const service = createAdminService({ orm, repoRoot });
  const editor = { subject: "ed@example.com", email: "ed@example.com", groups: ["mftl-editors"], roles: ["editor"] };
  const reviewer = { subject: "rev@example.com", email: "rev@example.com", groups: ["mftl-reviewers"], roles: ["reviewer"] };

  const objects = await service.listObjects({ kind: "claims" });
  assert.equal(objects.length, 8);
  const target = objects.find((item) => item.objectId === "CLAIM-MES-INANA-001");
  assert.ok(target, "CLAIM-MES-INANA-001 exists in baseline");

  const payload = { ...target.payload, notes: "Updated by admin smoke test." };
  const draft = await service.createDraft(editor, {
    kind: "claims",
    objectId: "CLAIM-MES-INANA-001",
    operation: "update",
    baseHash: target.sha256,
    payload,
  });
  assert.equal(draft.status, "draft");
  assert.equal(draft.version, 1);

  const other = objects.find((item) => item.objectId === "CLAIM-MES-INANA-002");
  assert.ok(other, "CLAIM-MES-INANA-002 exists in baseline");
  await assert.rejects(
    () => service.createDraft(editor, { kind: "claims", objectId: "CLAIM-MES-INANA-002", operation: "update", baseHash: "deadbeef", payload: other.payload }),
    (error) => error instanceof AdminServiceError && error.code === "base_hash_mismatch",
    "stale baseHash is rejected"
  );
  await assert.rejects(
    () => service.createDraft(editor, { kind: "claims", objectId: "CLAIM-MES-INANA-001", operation: "update", baseHash: "deadbeef", payload }),
    (error) => error instanceof AdminServiceError && error.code === "active_draft_exists",
    "second draft for the same object is rejected while one is active"
  );
  await assert.rejects(
    () => service.reviewDraft(reviewer, draft.id, { decision: "approved", note: "skip submit" }),
    (error) => error instanceof AdminServiceError && error.code === "invalid_transition",
    "review before submit is rejected"
  );

  await service.submitDraft(editor, draft.id);
  const rejected = await service.reviewDraft(reviewer, draft.id, { decision: "rejected", note: "Needs source locator." });
  assert.equal(rejected.status, "rejected");

  const revised = await service.updateDraft(editor, draft.id, { expectedVersion: rejected.version, payload });
  assert.equal(revised.status, "draft");
  assert.equal(revised.version, rejected.version + 1);

  await assert.rejects(
    () => service.updateDraft(editor, draft.id, { expectedVersion: 1, payload }),
    (error) => error instanceof AdminServiceError && error.code === "version_conflict",
    "optimistic version conflict is rejected"
  );

  await service.submitDraft(editor, draft.id);
  await service.reviewDraft(reviewer, draft.id, { decision: "approved", note: "OK" });

  const bundle = await service.exportApproved(reviewer);
  assert.equal(bundle.format, "mftl-admin-json-export.v1");
  assert.equal(bundle.files.length, 1);
  assert.equal(bundle.files[0].path, "data/claims/CLAIM-MES-INANA-001.json");
  assert.equal(bundle.files[0].payload.notes, "Updated by admin smoke test.");
  assert.equal(bundle.files[0].baseHash, target.sha256);

  const audits = await service.listAudit(50);
  const actions = audits.map((event) => event.action);
  for (const expected of ["draft.created", "draft.submitted", "draft.rejected", "draft.updated", "draft.approved", "export.generated"]) {
    assert.ok(actions.includes(expected), `audit contains ${expected}`);
  }

  console.log("ADMIN SMOKE PASS:", JSON.stringify({ scanned: scan.objects.length, drafts: 1, exports: bundle.files.length, audits: audits.length }));
} finally {
  await orm.close(true);
}
