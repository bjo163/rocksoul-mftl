export const DATASETS = Object.freeze({
  records: { directory: "records", schema: "myth-record.schema.json", idField: "id" },
  candidates: { directory: "candidates", schema: "discovery-candidate.schema.json", idField: "candidate_id" },
  objects: { directory: "objects", schema: "mftl-record.schema.json", idField: "id" },
  entities: { directory: "entities", schema: "entity-record.schema.json", idField: "id" },
  claims: { directory: "claims", schema: "claim-record.schema.json", idField: "id" },
  sources: { directory: "sources", schema: "source-record.schema.json", idField: "id" },
  evidence: { directory: "evidence", schema: "evidence-record.schema.json", idField: "id" },
  drift: { directory: "drift", schema: "narrative-drift.schema.json", idField: "id" },
  benchmarks: { directory: "benchmarks", schema: "epistemic-benchmark.schema.json", idField: "id" },
});

export const DRAFT_OPERATIONS = Object.freeze(["create", "update", "archive"]);
export const DRAFT_STATUSES = Object.freeze(["draft", "in_review", "approved", "exported", "rejected", "cancelled"]);

export function relativeFile(kind, objectId) {
  const dataset = DATASETS[kind];
  if (!dataset) throw new Error(`Unsupported data type: ${kind}`);
  return `data/${dataset.directory}/${objectId}.json`;
}
