import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRegistry } from "../src/registry.mjs";
import { createOrm, repoRoot } from "../src/orm.mjs";
import { scanBaseline, importBaseline } from "../src/addons/corpus-snapshot/import.mjs";
import { createDraftService } from "../src/addons/draft-review/service.mjs";
import { createExportService } from "../src/addons/json-export/export.mjs";
import { createOnboardingService } from "../src/addons/base/onboarding.mjs";
import { AdminUser } from "../src/addons/base/entities.mjs";
import { AdminServiceError } from "../src/addons/base/errors.mjs";
import { listAudit } from "../src/addons/base/audit.mjs";
import { listObjects } from "../src/addons/corpus-snapshot/queries.mjs";
import { createSsoAuthenticator } from "../src/auth.mjs";

// Registry: dependency order and cycle rejection.
const registry = await loadRegistry();
assert.deepEqual(registry.order, ["base", "corpus-snapshot", "draft-review", "json-export"], "addons load in dependency order");

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mftl-addons-"));
try {
  for (const [name, depends] of [["cycle-a", ["cycle-b"]], ["cycle-b", ["cycle-a"]]]) {
    const dir = path.join(fixtureRoot, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "addon.json"), JSON.stringify({ name, version: "1.0.0", depends }));
  }
  await assert.rejects(
    () => loadRegistry(fixtureRoot),
    (error) => /cycle/i.test(error.message),
    "dependency cycles are rejected"
  );
} finally {
  fs.rmSync(fixtureRoot, { recursive: true, force: true });
}

const orm = await createOrm({ dbName: ":memory:", registry });
try {
  await orm.migrator.up();

  // Baseline import: full scan, schema-gated, idempotent.
  const scan = scanBaseline({ repoRoot });
  assert.equal(scan.errors.length, 0, `baseline errors: ${JSON.stringify(scan.errors)}`);
  assert.equal(scan.objects.length, 52);
  const firstImport = await importBaseline(orm, scan);
  assert.equal(firstImport.inserted, 52);
  const secondImport = await importBaseline(orm, scan);
  assert.equal(secondImport.inserted, 0);
  assert.equal(secondImport.unchanged, 52);

  // Onboarding: first admin via bootstrap token, then closed.
  const bootstrapEnv = { MFTL_BOOTSTRAP_TOKEN: "smoke-bootstrap-token" };
  const onboarding = createOnboardingService({ orm, env: bootstrapEnv });
  assert.equal((await onboarding.status()).setupRequired, true, "empty database requires setup");

  const noTokenService = createOnboardingService({ orm, env: {} });
  await assert.rejects(
    () => noTokenService.complete({ subject: "x@y.z", email: "x@y.z", groups: [], roles: [] }, { bootstrapToken: "anything" }),
    (error) => error instanceof AdminServiceError && error.code === "setup_not_configured",
    "missing MFTL_BOOTSTRAP_TOKEN fails closed"
  );
  await assert.rejects(
    () => onboarding.complete({ subject: "x@y.z", email: "x@y.z", groups: [], roles: [] }, { bootstrapToken: "wrong" }),
    (error) => error instanceof AdminServiceError && error.code === "invalid_bootstrap_token",
    "wrong bootstrap token is rejected"
  );

  const firstAdmin = { subject: "admin@example.com", email: "admin@example.com", groups: [], roles: [] };
  const onboarded = await onboarding.complete(firstAdmin, { bootstrapToken: "smoke-bootstrap-token" });
  assert.ok(onboarded.roles.includes("admin"), "onboarding grants the admin role");
  assert.equal((await onboarding.status()).setupRequired, false, "setup closes after first admin");
  await assert.rejects(
    () => onboarding.complete(firstAdmin, { bootstrapToken: "smoke-bootstrap-token" }),
    (error) => error instanceof AdminServiceError && error.code === "setup_already_done",
    "second onboarding attempt is rejected"
  );

  // Role resolution: persisted admin wins even with an empty group map.
  const authenticate = createSsoAuthenticator(
    { MFTL_SSO_PROXY_TOKEN: "proxy-secret", MFTL_SSO_ROLE_MAP: "{}" },
    {
      resolveRoles: async (email) => {
        const em = orm.em.fork();
        const user = await em.findOne(AdminUser, { email });
        return user ? [user.role] : [];
      },
    }
  );
  const headers = {
    "x-mftl-proxy-token": "proxy-secret",
    "x-mftl-auth-user": "admin@example.com",
    "x-mftl-auth-email": "admin@example.com",
    "x-mftl-auth-groups": "",
  };
  const adminAuth = await authenticate({ headers });
  assert.equal(adminAuth.ok, true);
  assert.deepEqual(adminAuth.actor.roles, ["admin"], "persisted admin resolves without group mapping");
  const missingToken = await authenticate({ headers: { ...headers, "x-mftl-proxy-token": "bad" } });
  assert.equal(missingToken.ok, false);
  assert.equal(missingToken.status, 401);

  // Draft workflow over the imported snapshots.
  const drafts = createDraftService({ orm, repoRoot });
  const exporter = createExportService({ orm });
  const editor = { subject: "ed@example.com", email: "ed@example.com", groups: ["mftl-editors"], roles: ["editor"] };
  const reviewer = { subject: "rev@example.com", email: "rev@example.com", groups: ["mftl-reviewers"], roles: ["reviewer"] };

  const objects = await listObjects(orm, { kind: "claims" });
  assert.equal(objects.length, 8);
  const target = objects.find((item) => item.objectId === "CLAIM-MES-INANA-001");
  assert.ok(target, "CLAIM-MES-INANA-001 exists in baseline");

  const payload = { ...target.payload, notes: "Updated by admin smoke test." };
  const draft = await drafts.createDraft(editor, {
    kind: "claims",
    objectId: "CLAIM-MES-INANA-001",
    operation: "update",
    baseHash: target.sha256,
    payload,
  });
  assert.equal(draft.status, "draft");
  assert.equal(draft.version, 1);

  const other = objects.find((item) => item.objectId === "CLAIM-MES-INANA-002");
  await assert.rejects(
    () => drafts.createDraft(editor, { kind: "claims", objectId: "CLAIM-MES-INANA-002", operation: "update", baseHash: "deadbeef", payload: other.payload }),
    (error) => error instanceof AdminServiceError && error.code === "base_hash_mismatch",
    "stale baseHash is rejected"
  );
  await assert.rejects(
    () => drafts.createDraft(editor, { kind: "claims", objectId: "CLAIM-MES-INANA-001", operation: "update", baseHash: "deadbeef", payload }),
    (error) => error instanceof AdminServiceError && error.code === "active_draft_exists",
    "second draft for the same object is rejected while one is active"
  );
  await assert.rejects(
    () => drafts.reviewDraft(reviewer, draft.id, { decision: "approved", note: "skip submit" }),
    (error) => error instanceof AdminServiceError && error.code === "invalid_transition",
    "review before submit is rejected"
  );

  await drafts.submitDraft(editor, draft.id);
  const rejected = await drafts.reviewDraft(reviewer, draft.id, { decision: "rejected", note: "Needs source locator." });
  assert.equal(rejected.status, "rejected");

  const revised = await drafts.updateDraft(editor, draft.id, { expectedVersion: rejected.version, payload });
  assert.equal(revised.status, "draft");
  assert.equal(revised.version, rejected.version + 1);

  await assert.rejects(
    () => drafts.updateDraft(editor, draft.id, { expectedVersion: 1, payload }),
    (error) => error instanceof AdminServiceError && error.code === "version_conflict",
    "optimistic version conflict is rejected"
  );

  await drafts.submitDraft(editor, draft.id);
  await drafts.reviewDraft(reviewer, draft.id, { decision: "approved", note: "OK" });

  const bundle = await exporter.exportApproved(reviewer);
  assert.equal(bundle.format, "mftl-admin-json-export.v1");
  assert.equal(bundle.files.length, 1);
  assert.equal(bundle.files[0].path, "data/claims/CLAIM-MES-INANA-001.json");
  assert.equal(bundle.files[0].payload.notes, "Updated by admin smoke test.");
  assert.equal(bundle.files[0].baseHash, target.sha256);

  const audits = await listAudit(orm, 50);
  const actions = audits.map((event) => event.action);
  for (const expected of ["onboarding.completed", "draft.created", "draft.submitted", "draft.rejected", "draft.updated", "draft.approved", "export.generated"]) {
    assert.ok(actions.includes(expected), `audit contains ${expected}`);
  }

  console.log("ADMIN SMOKE PASS:", JSON.stringify({
    addons: registry.order,
    baseline: scan.objects.length,
    onboarding: "first admin persisted, flow closed",
    drafts: 1,
    exports: bundle.files.length,
    audits: audits.length,
  }));
} finally {
  await orm.close(true);
}
