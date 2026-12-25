import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Admin ERP ModelExplorer and bilingual dictionaries cover all model contracts", () => {
  const root = process.cwd();
  const adminAppPath = path.join(root, "apps/web/src/admin/AdminApp.tsx");
  const modelExplorerPath = path.join(root, "apps/web/src/admin/ModelExplorer.tsx");
  const adminClientPath = path.join(root, "apps/web/src/admin/client.ts");
  const adminI18nPath = path.join(root, "apps/web/src/admin/i18n.ts");

  assert.ok(fs.existsSync(modelExplorerPath), "ModelExplorer.tsx must exist");

  const appSource = fs.readFileSync(adminAppPath, "utf8");
  assert.ok(appSource.includes("ModelExplorer"), "AdminApp must mount ModelExplorer");
  assert.ok(appSource.includes('"models"'), "AdminApp must include models tab");
  assert.ok(appSource.includes("adminApi.models()"), "AdminApp must fetch registered models");

  const clientSource = fs.readFileSync(adminClientPath, "utf8");
  for (const method of ["models", "modelRecords", "createModelRecord", "updateModelRecord", "deleteModelRecord", "exportTranslations"]) {
    assert.ok(clientSource.includes(method), `admin client must export ${method}`);
  }
  assert.ok(clientSource.includes("/api/admin/models"), "admin client must call /api/admin/models");
  assert.ok(clientSource.includes("/api/admin/ui-translations/export"), "admin client must call /api/admin/ui-translations/export");

  const explorerSource = fs.readFileSync(modelExplorerPath, "utf8");
  assert.doesNotMatch(explorerSource, /<img\b/i, "ModelExplorer must not use raw <img>");
  for (const fieldType of ['"selection"', '"boolean"', '"m2o"', '"datetime"', '"json"', '"integer"']) {
    assert.ok(explorerSource.includes(fieldType), `ModelExplorer must handle field type ${fieldType}`);
  }
  assert.ok(explorerSource.includes("expectedVersion"), "ModelExplorer must send expectedVersion for optimistic locking");

  const i18nSource = fs.readFileSync(adminI18nPath, "utf8");
  for (const key of ["modelsTab", "modelsStat", "modelNewRecord", "modelSave", "modelDelete", "modelExportTranslations"]) {
    assert.ok(i18nSource.includes(`${key}:`), `admin i18n must define ${key}`);
  }
});
