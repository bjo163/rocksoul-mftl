import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Records component files exist, enforce asset rules, and preserve anchor targets", () => {
  const root = process.cwd();
  const files = [
    "apps/web/src/components/records/RecordDetail.tsx",
    "apps/web/src/components/records/ArchiveExplorer.tsx",
    "apps/web/src/components/records/MethodStack.tsx",
  ];

  for (const file of files) {
    const fullPath = path.join(root, file);
    assert.ok(fs.existsSync(fullPath), `${file} must exist`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.doesNotMatch(content, /<img\b/i, `${file} must not use raw <img>`);
  }

  const explorerContent = fs.readFileSync(
    path.join(root, "apps/web/src/components/records/ArchiveExplorer.tsx"),
    "utf8"
  );
  assert.ok(explorerContent.includes('id="explorer"'), 'ArchiveExplorer must preserve id="explorer"');

  const methodContent = fs.readFileSync(
    path.join(root, "apps/web/src/components/records/MethodStack.tsx"),
    "utf8"
  );
  assert.ok(methodContent.includes('id="method"'), 'MethodStack must preserve id="method"');
  assert.ok(methodContent.includes("lunar-observatory.svg"), "MethodStack must link lunar-observatory.svg asset");
});

