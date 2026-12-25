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
import { createModelCrud } from "../src/model/crud.mjs";
import { createAdminServer } from "../src/server.mjs";

// Registry: dependency order and cycle rejection.
const registry = await loadRegistry();
assert.deepEqual(
  registry.order,
  ["base", "admin-user", "auth", "corpus-snapshot", "draft-review", "json-export", "settings", "task", "ui-translation"],
  "addons load in dependency order"
);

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

  // Onboarding: default MFTL Bot exists, human Superadmin onboarding required, then closed.
  const botRecord = await orm.em.fork().findOne(AdminUser, { id: "mftl-bot" });
  assert.ok(botRecord, "default MFTL Bot system user is seeded by migration");
  assert.equal(botRecord.isBot, true, "MFTL Bot is marked isBot=true");
  assert.equal(botRecord.role, "bot", "MFTL Bot has bot role");

  const bootstrapEnv = { MFTL_BOOTSTRAP_TOKEN: "smoke-bootstrap-token" };
  const onboarding = createOnboardingService({ orm, env: bootstrapEnv });
  const initialStatus = await onboarding.status();
  assert.equal(initialStatus.setupRequired, true, "database with only bot user still requires superadmin setup");
  assert.deepEqual(initialStatus.defaultUsers, { bot: true, superadmin: false });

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

  const exportedDraft = await drafts.getDraft(draft.id);
  assert.equal(exportedDraft.status, "exported", "exported draft transitions to exported status");

  const followupDraft = await drafts.createDraft(editor, {
    kind: "claims",
    objectId: "CLAIM-MES-INANA-001",
    operation: "update",
    baseHash: target.sha256,
    payload: { ...target.payload, notes: "Follow-up after export." },
  });
  await drafts.cancelDraft(editor, followupDraft.id);

  await assert.rejects(
    () => drafts.createDraft(editor, { kind: "claims", objectId: "../escape", operation: "archive" }),
    (error) => error instanceof AdminServiceError && error.code === "invalid_draft",
    "unsafe objectId with path traversal is rejected"
  );

  const audits = await listAudit(orm, 50);
  const actions = audits.map((event) => event.action);
  for (const expected of ["onboarding.completed", "draft.created", "draft.submitted", "draft.rejected", "draft.updated", "draft.approved", "export.generated"]) {
    assert.ok(actions.includes(expected), `audit contains ${expected}`);
  }

  // ---- Generic model layer: registry, validation, ACL, guards ----
  const crud = createModelCrud({ orm, registry });
  const expectedModels = [
    "admin_audit_event",
    "admin_user",
    "admin_canonical_snapshot",
    "admin_draft",
    "admin_setting",
    "admin_task",
    "ui_translation",
  ];
  assert.deepEqual(registry.models.map((model) => model.name).sort(), [...expectedModels].sort(), "registry exposes all declared models");

  const adminActor = onboarded;
  const metaTask = crud.metadata("admin_task");
  assert.equal(metaTask.optimisticLock, true, "admin_task uses optimistic locking");
  const modelList = crud.listModels(adminActor);
  assert.equal(modelList.length, expectedModels.length);
  assert.equal(modelList.find((model) => model.name === "admin_canonical_snapshot").readOnly, true);

  const setting = await crud.create("admin_setting", adminActor, { key: "default_locale", value: "id", description: "UI locale" });
  assert.equal(setting.value, "id");
  await assert.rejects(
    () => crud.create("admin_setting", adminActor, { key: "default_locale", value: "en" }),
    (error) => error instanceof AdminServiceError && error.code === "unique_violation",
    "unique setting key is rejected"
  );
  await assert.rejects(
    () => crud.create("admin_setting", adminActor, { key: "missing_value" }),
    (error) => error instanceof AdminServiceError && error.code === "validation_failed",
    "required field validation runs server-side"
  );
  await assert.rejects(
    () => crud.create("admin_setting", adminActor, { key: "k", value: "v", bogus: 1 }),
    (error) => error instanceof AdminServiceError && error.code === "unknown_field",
    "unknown fields are rejected"
  );
  await crud.create("admin_setting", adminActor, { key: "page_size", value: "25" });

  const page = await crud.list("admin_setting", adminActor, new URLSearchParams("limit=1&offset=0&sort=key:asc"));
  assert.equal(page.total, 2, "pagination reports total");
  assert.equal(page.data.length, 1, "limit is applied");
  assert.equal(page.data[0].key, "default_locale", "sort order is applied");
  const filtered = await crud.list("admin_setting", adminActor, new URLSearchParams("q=page"));
  assert.equal(filtered.total, 1, "free-text query filters records");

  const updatedSetting = await crud.update("admin_setting", adminActor, setting.id, { value: "en" });
  assert.equal(updatedSetting.value, "en", "update applies writable fields");
  await assert.rejects(
    () => crud.update("admin_setting", adminActor, setting.id, { id: "other" }),
    (error) => error instanceof AdminServiceError && error.code === "readonly_field",
    "readonly fields are rejected on update"
  );
  await assert.rejects(
    () => crud.create("admin_setting", editor, { key: "editor_key", value: "x" }),
    (error) => error instanceof AdminServiceError && error.code === "model_forbidden",
    "editor cannot create settings"
  );
  const editorRead = await crud.list("admin_setting", editor, new URLSearchParams(""));
  assert.equal(editorRead.total, 2, "editor can read settings");
  await assert.rejects(
    () => crud.create("admin_canonical_snapshot", adminActor, { objectKey: "x:y", kind: "claims", objectId: "y", sourcePath: "p", sha256: "h", rawJson: {} }),
    (error) => error instanceof AdminServiceError && error.code === "model_read_only",
    "read-only models reject writes"
  );

  // Admin identity guards: no self-demotion, no self-unlink, no bot mutation.
  await assert.rejects(
    () => crud.update("admin_user", adminActor, "mftl-bot", { subject: "Hacked Bot" }),
    (error) => error instanceof AdminServiceError && error.code === "update_forbidden",
    "system bot cannot be updated"
  );
  await assert.rejects(
    () => crud.unlink("admin_user", adminActor, "mftl-bot"),
    (error) => error instanceof AdminServiceError && error.code === "unlink_forbidden",
    "system bot cannot be unlinked"
  );
  const adminRow = await orm.em.fork().findOne(AdminUser, { email: firstAdmin.email });
  assert.ok(adminRow, "onboarded admin row exists");
  const onboardedAdminId = adminRow.id;
  await assert.rejects(
    () => crud.update("admin_user", adminActor, onboardedAdminId, { role: "editor" }),
    (error) => error instanceof AdminServiceError && error.code === "update_forbidden",
    "admin cannot demote self"
  );
  await assert.rejects(
    () => crud.unlink("admin_user", adminActor, onboardedAdminId),
    (error) => error instanceof AdminServiceError && error.code === "unlink_forbidden",
    "admin cannot unlink self"
  );
  const secondAdmin = await crud.create("admin_user", adminActor, { email: "Second@Example.COM", subject: "second@example.com", role: "editor" });
  assert.equal(secondAdmin.email, "second@example.com", "admin_user email is normalized to lowercase");
  const promoted = await crud.update("admin_user", adminActor, secondAdmin.id, { role: "reviewer" });
  assert.equal(promoted.role, "reviewer", "other admin records can be updated");
  await crud.unlink("admin_user", adminActor, secondAdmin.id);

  // Task model: defaults, datetime coercion, optimistic lock, m2o reference.
  const task = await crud.create("admin_task", editor, { title: "Review Inana draft", dueAt: "2026-12-30T10:00:00Z" });
  assert.equal(task.dueAt, "2026-12-30T10:00:00.000Z", "datetime field is coerced and serialized");
  assert.equal(task.status, "open", "task status default applies");
  assert.equal(task.priority, "p1", "task priority default applies");
  assert.equal(task.version, 1, "task starts at version 1");
  assert.ok(task.createUid, "Odoo createUid metadata is populated");
  assert.ok(task.createDate, "Odoo createDate metadata is populated");
  assert.equal(task.writeUid, task.createUid, "Odoo writeUid matches createUid on create");
  assert.ok(task.writeDate, "Odoo writeDate metadata is populated");
  await assert.rejects(
    () => crud.update("admin_task", editor, task.id, { title: "Renamed" }),
    (error) => error instanceof AdminServiceError && error.code === "expected_version_required",
    "locked models require expectedVersion"
  );
  await assert.rejects(
    () => crud.update("admin_task", editor, task.id, { expectedVersion: 99, title: "Renamed" }),
    (error) => error instanceof AdminServiceError && error.code === "version_conflict",
    "stale expectedVersion is rejected"
  );
  const taskUpdated = await crud.update("admin_task", adminActor, task.id, { expectedVersion: task.version, status: "in_progress" });
  assert.equal(taskUpdated.version, 2, "version increments on update");
  assert.equal(taskUpdated.status, "in_progress");
  assert.equal(taskUpdated.createUid, task.createUid, "createUid stays unchanged on update");
  assert.equal(taskUpdated.writeUid, onboardedAdminId, "writeUid updates to actor uid on update");
  assert.ok(taskUpdated.writeDate >= task.writeDate, "writeDate advances on update");
  await assert.rejects(
    () => crud.create("admin_task", editor, { title: "Bad link", draftId: "missing-draft" }),
    (error) => error instanceof AdminServiceError && error.code === "m2o_not_found",
    "m2o targets must exist"
  );
  const linkedTask = await crud.create("admin_task", editor, { title: "Linked task", draftId: draft.id });
  assert.equal(linkedTask.draftId, draft.id, "valid m2o reference is stored");
  await assert.rejects(
    () => crud.create("admin_task", reviewer, { title: "Reviewer task" }),
    (error) => error instanceof AdminServiceError && error.code === "model_forbidden",
    "reviewer cannot create tasks"
  );

  // UI translation: composite unique, locale selection, export bundle.
  await crud.create("ui_translation", editor, { key: "appName", locale: "id", value: "Ruang kerja MFTL" });
  await assert.rejects(
    () => crud.create("ui_translation", editor, { key: "appName", locale: "id", value: "duplikat" }),
    (error) => error instanceof AdminServiceError && error.code === "unique_violation",
    "duplicate key+locale is rejected"
  );
  await assert.rejects(
    () => crud.create("ui_translation", editor, { key: "appName", locale: "fr", value: "x" }),
    (error) => error instanceof AdminServiceError && error.code === "validation_failed",
    "locale selection is enforced"
  );

  const modelAudits = await listAudit(orm, 100);
  const modelActions = modelAudits.map((event) => event.action);
  for (const expected of ["model.create", "model.update", "model.unlink"]) {
    assert.ok(modelActions.includes(expected), `audit contains ${expected}`);
  }

  // ---- HTTP round-trip through createAdminServer ----
  const httpEnv = {
    MFTL_SSO_PROXY_TOKEN: "{{SECRET_c7u8e53e}}",
    MFTL_SSO_ROLE_MAP: JSON.stringify({ "mftl-admins": "admin", "mftl-editors": "editor" }),
    MFTL_BOOTSTRAP_TOKEN: "{{SECRET_p5q6r7s8}}",
    MFTL_ADMIN_CORS_ORIGINS: "http://localhost:5173",
  };
  const { server } = await createAdminServer({ env: httpEnv, orm });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const adminHeaders = {
    "x-mftl-proxy-token": "{{SECRET_c7u8e53e}}",
    "x-mftl-auth-user": "admin@example.com",
    "x-mftl-auth-email": "admin@example.com",
    "x-mftl-auth-groups": "mftl-admins",
  };
  const editorHeaders = {
    ...adminHeaders,
    "x-mftl-auth-user": "http-editor@example.com",
    "x-mftl-auth-email": "http-editor@example.com",
    "x-mftl-auth-groups": "mftl-editors",
  };
  const call = async (path, { method = "GET", headers = adminHeaders, body } = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { ...headers, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    let response = await call("/health");
    assert.equal(response.status, 200, "health endpoint responds");
    response = await call("/api/admin/models");
    assert.equal(response.status, 200, "model list responds");
    assert.equal(response.body.data.length, expectedModels.length, "model list returns every model");
    response = await call("/api/admin/models", { headers: {} });
    assert.equal(response.status, 401, "model list requires the SSO proxy token");
    response = await call("/api/admin/models/admin_task");
    assert.equal(response.body.data.name, "admin_task", "single model metadata responds");
    response = await call("/api/admin/models/admin_setting/records?limit=1&sort=key:asc");
    assert.equal(response.status, 200, "record list responds");
    assert.ok(response.body.total >= 2, "record list reports total");
    response = await call("/api/admin/models/admin_setting/records", { method: "POST", body: { key: "http_key", value: "http" } });
    assert.equal(response.status, 201, "record create responds");
    response = await call("/api/admin/models/admin_task/records", { headers: editorHeaders, method: "POST", body: { title: "HTTP editor task" } });
    assert.equal(response.status, 201, "editor can create tasks over HTTP");
    response = await call("/api/admin/models/admin_setting/records", { headers: editorHeaders, method: "POST", body: { key: "blocked", value: "x" } });
    assert.equal(response.status, 403, "editor cannot create settings over HTTP");
    response = await call("/api/admin/models/admin_audit_event", { headers: editorHeaders });
    assert.equal(response.status, 403, "editor cannot inspect metadata for models without read permission");
    response = await call("/api/admin/models/does_not_exist");
    assert.equal(response.status, 404, "unknown model returns 404");
    response = await call("/api/admin/ui-translations/export", { method: "POST", body: {} });
    assert.equal(response.status, 200, "translation export responds");
    assert.equal(response.body.data.format, "mftl-ui-translations.v1", "export bundle format");
    assert.ok(response.body.data.entries.length >= 1, "export includes entries");

    // Config file endpoints
    response = await call("/api/admin/settings/config-file");
    assert.equal(response.status, 200, "get config file responds");
    assert.equal(response.body.ok, true);
    assert.equal(response.body.config.schemaVersion, "mftl.config.v1");

    // Editor can view
    response = await call("/api/admin/settings/config-file", { headers: editorHeaders });
    assert.equal(response.status, 200, "editor can get config file");
    assert.equal(response.body.ok, true);
    const baseConfig = response.body.config;

    // Editor cannot modify
    response = await call("/api/admin/settings/config-file", { headers: editorHeaders, method: "PUT", body: { config: baseConfig } });
    assert.equal(response.status, 403, "editor cannot update config file");

    // Admin can modify
    const updatedCfg = { ...baseConfig, branding: { ...baseConfig.branding, appName: "MFTL Updated" } };
    response = await call("/api/admin/settings/config-file", { method: "PUT", body: { config: updatedCfg } });
    assert.equal(response.status, 200, "admin can update config file");
    assert.equal(response.body.ok, true);
    assert.equal(response.body.config.branding.appName, "MFTL Updated");

    // Admin can reset
    response = await call("/api/admin/settings/config-file/reset", { method: "POST" });
    assert.equal(response.status, 200, "admin can reset config file");
    assert.equal(response.body.ok, true);
    assert.equal(response.body.config.branding.appName, "MFTL Admin & Observatory");

    // Editor cannot reset
    response = await call("/api/admin/settings/config-file/reset", { headers: editorHeaders, method: "POST" });
    assert.equal(response.status, 403, "editor cannot reset config file");

    // ---- Auth addon HTTP round-trip ----
    // 0. Public setup-status check (admin already exists)
    response = await call("/api/auth/setup-status", { headers: {} });
    assert.equal(response.status, 200, "public setup-status responds");
    assert.equal(response.body.setupRequired, false, "setupRequired is false once admin exists");

    // 0b. setup-admin rejects when admin already exists
    response = await call("/api/auth/setup-admin", {
      headers: {},
      method: "POST",
      body: { email: "another-admin@example.com", password: "Password123!", name: "Late Admin" },
    });
    assert.equal(response.status, 409, "setup-admin rejects when admin already exists");

    // 0c. Bot user cannot log in interactively
    response = await call("/api/auth/login", {
      headers: {},
      method: "POST",
      body: { email: "bot@mftl.local", password: "any-password" },
    });
    assert.equal(response.status, 403, "system bot login is forbidden");

    // 1. Register a new local user (since admin@example.com already exists, role should be "editor")
    response = await call("/api/auth/register", {
      headers: {},
      method: "POST",
      body: { email: "local.user@example.com", password: "Password123!", name: "Local User" },
    });
    assert.equal(response.status, 201, "register succeeds");
    assert.equal(response.body.ok, true);
    assert.equal(response.body.user.email, "local.user@example.com");
    assert.equal(response.body.user.subject, "Local User");
    assert.equal(response.body.user.role, "editor");
    assert.ok(response.body.token, "register returns session token");

    const bearerHeaders = { authorization: `Bearer ${response.body.token}` };

    // 2. Authenticate admin route with Bearer token
    response = await call("/api/admin/session", { headers: bearerHeaders });
    assert.equal(response.status, 200, "Bearer token authenticates /api/admin/session");
    assert.equal(response.body.data.email, "local.user@example.com");

    // 3. Get and update profile
    response = await call("/api/auth/profile", { headers: bearerHeaders });
    assert.equal(response.status, 200, "GET /api/auth/profile responds");
    assert.equal(response.body.email, "local.user@example.com");
    assert.equal(response.body.activeSessions, 1);

    response = await call("/api/auth/profile", {
      headers: bearerHeaders,
      method: "PUT",
      body: { name: "Updated Local User" },
    });
    assert.equal(response.status, 200, "PUT /api/auth/profile updates name");
    assert.equal(response.body.subject, "Updated Local User");

    // 4. Change password and login with new password
    response = await call("/api/auth/change-password", {
      headers: bearerHeaders,
      method: "POST",
      body: { currentPassword: "Password123!", newPassword: "NewPassword456!" },
    });
    assert.equal(response.status, 200, "change-password succeeds");

    response = await call("/api/auth/login", {
      headers: {},
      method: "POST",
      body: { email: "local.user@example.com", password: "NewPassword456!" },
    });
    assert.equal(response.status, 200, "login with new password succeeds");
    assert.ok(response.body.token, "login returns token");
    const loginHeaders = { authorization: `Bearer ${response.body.token}` };

    // 5. Forgot password and reset password (invalidates existing sessions)
    response = await call("/api/auth/forgot-password", {
      headers: {},
      method: "POST",
      body: { email: "local.user@example.com" },
    });
    assert.equal(response.status, 200, "forgot-password returns resetToken");
    assert.ok(response.body.resetToken);

    response = await call("/api/auth/reset-password", {
      headers: {},
      method: "POST",
      body: { resetToken: response.body.resetToken, newPassword: "ResetPassword789!" },
    });
    assert.equal(response.status, 200, "reset-password succeeds");
    assert.equal(response.body.message, "password_reset_success");

    // Old sessions should be invalidated after password reset
    response = await call("/api/auth/profile", { headers: loginHeaders });
    assert.equal(response.status, 401, "old sessions are invalidated after reset-password");

    // Login with reset password and then logout
    response = await call("/api/auth/login", {
      headers: {},
      method: "POST",
      body: { email: "local.user@example.com", password: "ResetPassword789!" },
    });
    assert.equal(response.status, 200, "login with reset password succeeds");
    const freshHeaders = { authorization: `Bearer ${response.body.token}` };

    response = await call("/api/auth/logout", { headers: freshHeaders, method: "POST", body: {} });
    assert.equal(response.status, 200, "logout succeeds");

    response = await call("/api/auth/profile", { headers: freshHeaders });
    assert.equal(response.status, 401, "session is invalidated after logout");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log("ADMIN SMOKE PASS:", JSON.stringify({
    addons: registry.order,
    models: registry.models.length,
    baseline: scan.objects.length,
    onboarding: "first admin persisted, flow closed",
    drafts: 1,
    exports: bundle.files.length,
    audits: modelAudits.length,
    http: "model CRUD, ACL, metadata, export verified",
  }));
} finally {
  await orm.close(true);
}
