import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Data hooks files exist and implement AbortController / reactive states", () => {
  const root = process.cwd();
  const useCorpusPath = path.join(root, "apps/web/src/hooks/useCorpus.ts");
  const useClaimChallengePath = path.join(root, "apps/web/src/hooks/useClaimChallenge.ts");
  const useRecordSearchPath = path.join(root, "apps/web/src/hooks/useRecordSearch.ts");

  assert.ok(fs.existsSync(useCorpusPath), "hooks/useCorpus.ts must exist");
  assert.ok(fs.existsSync(useClaimChallengePath), "hooks/useClaimChallenge.ts must exist");
  assert.ok(fs.existsSync(useRecordSearchPath), "hooks/useRecordSearch.ts must exist");

  const corpusContent = fs.readFileSync(useCorpusPath, "utf8");
  assert.ok(corpusContent.includes("useCorpus"), "must export useCorpus");
  assert.ok(corpusContent.includes("AbortController"), "useCorpus must manage AbortController");

  const challengeContent = fs.readFileSync(useClaimChallengePath, "utf8");
  assert.ok(challengeContent.includes("useClaimChallenge"), "must export useClaimChallenge");
  assert.ok(challengeContent.includes("AbortController"), "useClaimChallenge must manage AbortController");

  const searchContent = fs.readFileSync(useRecordSearchPath, "utf8");
  assert.ok(searchContent.includes("useRecordSearch"), "must export useRecordSearch");
  assert.ok(searchContent.includes("detail.claims") && searchContent.includes("detail.sources") && searchContent.includes("detail.entities"), "useRecordSearch must index claims, sources, and entities");
});

