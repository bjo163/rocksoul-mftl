export type Claim = {
  id: string;
  subject: string | null;
  predicate: string | null;
  object: string | null;
  claim_type: string | null;
  source_basis: string[];
  evidence_ids?: string[];
  epistemic_status?: string | null;
  confidence: number | null;
  notes?: string | null;
  record_id?: string;
  qualified_ref?: string;
};

export type Source = {
  id: string;
  title: string;
  source_type: string | null;
  primary_source: boolean;
  locator: string | null;
  author: string | null;
  date: string | null;
  authority?: string | null;
  reliability?: { score?: number | null; notes?: string | null } | null;
  record_id?: string;
  qualified_ref?: string;
};

export type Evidence = {
  id: string;
  target_id: string;
  source_id: string;
  stance: string;
  evidence_type: string;
  locator: string | null;
  summary: string | null;
  confidence: number | null;
  status: string | null;
  record_id?: string;
  qualified_ref?: string;
};

export type ClaimChallenge = {
  schema_version?: string;
  claim_id: string;
  qualified_ref?: string;
  record_id?: string;
  current_epistemic_status: string | null;
  support?: Evidence[];
  counterevidence?: Evidence[];
  strongest_counterevidence: Evidence | null;
  alternative_explanations: string[];
  what_would_change_this: string[];
  guardrail: string;
};

export type CorpusRecord = {
  id: string;
  title: string;
  family: string;
  record_type: string;
  region: string | null;
  status: string;
  confidence: number | null;
  qualified_ref?: string;
  detail: {
    summary: string | null;
    long_description: string | null;
    tradition: string | null;
    earliest_attestation: string | null;
    entities: Array<{ id: string; name: string; entity_type: string | null; roles: string[] }>;
    claims: Claim[];
    sources: Source[];
    evidence: Evidence[];
  };
};

export type Observatory = {
  benchmark_slots: Array<{ id: string; status: string; ref: string; failure_mode: string }>;
  drift_records: Array<{
    id: string;
    title: string;
    subject_ref: string;
    stages: Array<{ id: string; layer: string; ref: string; scope: string }>;
    drift_observations: Array<{ from: string; to: string; dimension: string; change: string; risk: string }>;
    guardrails: string[];
  }>;
  research_queue: Array<{
    id: string;
    name: string;
    status: string;
    region: string;
    candidate_type: string;
    source_count: number;
    authorities: string[];
    discovered_at: string | null;
  }>;
  coverage_points: Array<{
    id: string;
    label: string;
    kind: "canonical" | "candidate";
    region: string;
    lat: number;
    lon: number;
    estimated: boolean;
    status?: string;
  }>;
  freshness_events: Array<{ type: string; id: string; label: string; date: string; age_days: number }>;
  research_velocity: Array<{ date: string; total: number; types: Record<string, number> }>;
  cross_repo_refs: Array<{ ref: string; domain: string; source_record_id: string }>;
  conspiracy: {
    integrity_code: string;
    lane_active: boolean;
    lane: unknown;
    staged_candidates: Array<{ id: string; name: string; status: string; region: string }>;
  };
  confidence_distribution: Record<string, number>;
};

export type CorpusAnalytics = {
  provenance_completeness: {
    claims_total: number;
    claims_with_evidence: number;
    sources_total: number;
    sources_with_locators: number;
    source_basis_density: number;
  };
  source_reliability_average: number | null;
  claim_epistemic: Record<string, number>;
  evidence_stance: Record<string, number>;
  source_authority: Record<string, number>;
  candidate_pipeline: Record<string, number>;
  evidence_types: Record<string, number>;
  drift: { records: number; risks: Record<string, number> };
  benchmark: { target: number; canonical: number; candidate: number; research_issue: number };
  automation: {
    steward: string;
    schedule: string;
    parallel_lanes: Array<{ id: string; candidate_type: string }>;
  };
  observatory?: Observatory;
};

export type CorpusIndex = {
  schema_version: string;
  generated_at: string;
  counts: {
    canonical_records: number;
    candidates: number;
    merged_candidates: number;
    entities: number;
    claims: number;
    sources: number;
    evidence: number;
    families: number;
    regions: number;
    canonical_regions: Record<string, number>;
  };
  analytics?: CorpusAnalytics;
  records: CorpusRecord[];
};

