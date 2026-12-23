import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("API client module files exist and export required interfaces", () => {
  const root = process.cwd();
  const typesPath = path.join(root, "apps/web/src/api/types.ts");
  const endpointsPath = path.join(root, "apps/web/src/api/endpoints.ts");
  const clientPath = path.join(root, "apps/web/src/api/client.ts");

  assert.ok(fs.existsSync(typesPath), "apps/web/src/api/types.ts must exist");
  assert.ok(fs.existsSync(endpointsPath), "apps/web/src/api/endpoints.ts must exist");
  assert.ok(fs.existsSync(clientPath), "apps/web/src/api/client.ts must exist");

  const clientContent = fs.readFileSync(clientPath, "utf8");
  assert.ok(clientContent.includes("fetchCorpusIndex"), "client.ts must export fetchCorpusIndex");
  assert.ok(clientContent.includes("fetchClaimChallenge"), "client.ts must export fetchClaimChallenge");
  assert.ok(clientContent.includes("AbortController") || clientContent.includes("AbortSignal"), "client.ts must support AbortSignal cancellation");
});

