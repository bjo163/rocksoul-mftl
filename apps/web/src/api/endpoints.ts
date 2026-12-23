export const API_ENDPOINTS = {
  CORPUS_INDEX: "/data/corpus-index.json",
  BENCHMARK: "/data/epistemic-benchmark.json",
  NARRATIVE_DRIFT: "/data/narrative-drift.json",
  CLAIM_CHALLENGE: (claimId: string) => `/api/v1/claims/${encodeURIComponent(claimId)}/challenge`,
  CLAIM_CHALLENGE_STATIC: (claimId: string) => `/api/v1/challenges/${encodeURIComponent(claimId)}.json`,
  RECORD_DETAIL: (recordId: string) => `/api/v1/records/${encodeURIComponent(recordId)}.json`,
  SEARCH: "/api/v1/search/index.json",
} as const;

