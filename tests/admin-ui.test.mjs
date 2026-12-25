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
  for (const odooMeta of ["create_uid", "create_date", "write_uid", "write_date"]) {
    assert.ok(explorerSource.includes(odooMeta), `ModelExplorer must render Odoo metadata ${odooMeta}`);
  }

  const i18nSource = fs.readFileSync(adminI18nPath, "utf8");
  for (const key of ["modelsTab", "modelsStat", "modelNewRecord", "modelSave", "modelDelete", "modelExportTranslations", "configTab", "myProfile", "logout"]) {
    assert.ok(i18nSource.includes(`${key}:`), `admin i18n must define ${key}`);
  }
});

test("User Auth UI, SettingsConfigView, and config/mftl.config.json contracts", () => {
  const root = process.cwd();
  const authFiles = [
    "apps/web/src/auth/types.ts",
    "apps/web/src/auth/authClient.ts",
    "apps/web/src/auth/AuthContext.tsx",
    "apps/web/src/auth/SetupAdminView.tsx",
    "apps/web/src/auth/LoginView.tsx",
    "apps/web/src/auth/RegisterView.tsx",
    "apps/web/src/auth/ForgotPasswordView.tsx",
    "apps/web/src/auth/ProfileView.tsx",
    "apps/web/src/auth/auth.css",
    "apps/web/src/auth/index.ts",
  ];
  for (const rel of authFiles) {
    assert.ok(fs.existsSync(path.join(root, rel)), `${rel} must exist`);
  }

  const settingsViewPath = path.join(root, "apps/web/src/admin/SettingsConfigView.tsx");
  assert.ok(fs.existsSync(settingsViewPath), "SettingsConfigView.tsx must exist");
  const settingsSource = fs.readFileSync(settingsViewPath, "utf8");
  assert.ok(settingsSource.includes("getConfigFile"), "SettingsConfigView must fetch config file");
  assert.ok(settingsSource.includes("saveConfigFile"), "SettingsConfigView must save config file");
  assert.ok(settingsSource.includes("resetConfigFile"), "SettingsConfigView must reset config file");

  const appSource = fs.readFileSync(path.join(root, "apps/web/src/App.tsx"), "utf8");
  for (const route of ["/setup", "/login", "/register", "/forgot-password", "/profile", "/admin"]) {
    assert.ok(appSource.includes(route), `App.tsx must handle route ${route}`);
  }
  assert.ok(appSource.includes("AuthProvider"), "App.tsx must wrap routes with AuthProvider");

  const configPath = path.join(root, "config/mftl.config.json");
  assert.ok(fs.existsSync(configPath), "config/mftl.config.json must exist");
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  assert.equal(config.schemaVersion, "mftl.config.v1");
  assert.ok(config.system && config.security && config.localization && config.branding && config.api);
});

