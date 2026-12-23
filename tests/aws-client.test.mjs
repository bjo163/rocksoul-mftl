import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("AWS Universal API client adapter exists and exports required methods", () => {
  const root = process.cwd();
  const awsClientPath = path.join(root, "apps/web/src/api/aws-client.ts");
  assert.ok(fs.existsSync(awsClientPath), "aws-client.ts must exist");

  const content = fs.readFileSync(awsClientPath, "utf8");
  assert.ok(content.includes("fetchEngineCatalog"), "must export fetchEngineCatalog");
  assert.ok(content.includes("fetchAwsHealth"), "must export fetchAwsHealth");
  assert.ok(content.includes("evaluateMizan"), "must export evaluateMizan");
});

