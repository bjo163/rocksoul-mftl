import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Evidence components exist and present balanced dual-perspective UI", () => {
  const root = process.cwd();
  const files = [
    "apps/web/src/components/evidence/EvidenceTrail.tsx",
    "apps/web/src/components/evidence/ClaimEvidenceMatrix.tsx",
    "apps/web/src/components/evidence/EvidenceCoverage.tsx",
    "apps/web/src/components/evidence/SourceLineage.tsx",
  ];

  for (const file of files) {
    const fullPath = path.join(root, file);
    assert.ok(fs.existsSync(fullPath), `${file} must exist`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.doesNotMatch(content, /<img\b/i, `${file} must not use raw <img>`);
  }

  const trailContent = fs.readFileSync(path.join(root, "apps/web/src/components/evidence/EvidenceTrail.tsx"), "utf8");
  assert.ok(trailContent.includes('t("descriptionNotVerdict")'), "Trail must emphasize objective non-verdict review through the shared i18n key");

  const messagesContent = fs.readFileSync(path.join(root, "apps/web/src/i18n/messages.ts"), "utf8");
  assert.ok(messagesContent.includes('descriptionNotVerdict: "DESCRIPTION · NOT A VERDICT"'), "English UI must keep the non-verdict wording");
  assert.ok(messagesContent.includes('descriptionNotVerdict: "DESKRIPSI · BUKAN VONIS"'), "Indonesian UI must keep the non-verdict wording");
  assert.ok(trailContent.includes("useClaimChallenge"), "EvidenceTrail must use useClaimChallenge hook");

  const matrixContent = fs.readFileSync(path.join(root, "apps/web/src/components/evidence/ClaimEvidenceMatrix.tsx"), "utf8");
  assert.ok(matrixContent.includes("matrix-feature"), "ClaimEvidenceMatrix must preserve matrix-feature class");
});

