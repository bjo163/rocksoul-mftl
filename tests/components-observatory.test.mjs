import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Observatory component files exist, enforce asset rules, and preserve test targets", () => {
  const root = process.cwd();
  const files = [
    "apps/web/src/components/observatory/NarrativeDriftTimeline.tsx",
    "apps/web/src/components/observatory/BenchmarkGrid.tsx",
    "apps/web/src/components/observatory/ResearchPipeline.tsx",
    "apps/web/src/components/observatory/WorldEvidenceMap.tsx",
    "apps/web/src/components/observatory/ExploratoryInquiry.tsx",
    "apps/web/src/components/observatory/AtlasBand.tsx",
    "apps/web/src/components/observatory/CommandCenter.tsx",
  ];

  for (const file of files) {
    const fullPath = path.join(root, file);
    assert.ok(fs.existsSync(fullPath), `${file} must exist`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.doesNotMatch(content, /<img\b/i, `${file} must not use raw <img>`);
  }

  const inquiryContent = fs.readFileSync(
    path.join(root, "apps/web/src/components/observatory/ExploratoryInquiry.tsx"),
    "utf8"
  );
  assert.ok(inquiryContent.includes('id="conspiracy"'), 'ExploratoryInquiry must preserve id="conspiracy" target');

  const benchmarkContent = fs.readFileSync(
    path.join(root, "apps/web/src/components/observatory/BenchmarkGrid.tsx"),
    "utf8"
  );
  assert.ok(benchmarkContent.includes('id="benchmark"'), 'BenchmarkGrid must preserve id="benchmark" target');

  const atlasContent = fs.readFileSync(path.join(root, "apps/web/src/components/observatory/AtlasBand.tsx"), "utf8");
  assert.ok(atlasContent.includes('id="map"'), 'AtlasBand must preserve id="map" target');
});

