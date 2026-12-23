import React from "react";
import { MoonWitnessAssetImage, StatusBadge } from "@rocksoul/ui";
import type { CorpusIndex, CorpusRecord, Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";
import type { PublicMessageKey } from "../../i18n/messages";
import { MetricBars } from "../common/MetricBars";
import { ObservatoryBars } from "../common/ObservatoryBars";
import { ResearchDivider } from "../common/ResearchDivider";
import { ClaimEvidenceMatrix } from "../evidence/ClaimEvidenceMatrix";
import { EvidenceCoverage } from "../evidence/EvidenceCoverage";
import { SourceLineage } from "../evidence/SourceLineage";
import { AtlasBand } from "./AtlasBand";
import { BenchmarkGrid } from "./BenchmarkGrid";
import { ExploratoryInquiry } from "./ExploratoryInquiry";
import { NarrativeDriftTimeline } from "./NarrativeDriftTimeline";
import { ResearchPipeline } from "./ResearchPipeline";

type Translator = (key: PublicMessageKey) => string;

export interface CommandCenterProps {
  index: CorpusIndex;
  selectedRecord: CorpusRecord | null;
}

function ResearchActivityPanel({ velocity, t }: { velocity: Observatory["research_velocity"]; t: Translator }) {
  const rows = velocity.slice(-10);
  const max = Math.max(1, ...rows.map((row) => row.total));
  return (
    <section className="command-card activity-card">
      <div className="command-card-head">
        <div><p className="mw-eyebrow">{t("researchActivity")}</p><h3>{t("recentCorpusChanges")}</h3></div>
        <span>{rows.length || 0} {t("latestSnapshots")}</span>
      </div>
      <div className="activity-bars">
        {rows.length ? rows.map((row) => (
          <div key={row.date} className="activity-column" title={`${row.date}: ${row.total} ${t("researchObjects")}`}>
            <div className="activity-stack">
              <i style={{ height: `${Math.max(9, (row.total / max) * 100)}%` }} />
              <b style={{ height: `${Math.max(5, ((row.types.evidence ?? 0) / max) * 100)}%` }} />
            </div>
            <span>{row.date.slice(5)}</span>
          </div>
        )) : <p className="muted">{t("recentCorpusChanges")}</p>}
      </div>
      <div className="chart-legend">
        <span><i className="legend-red" />{t("researchObjects")}</span>
        <span><i className="legend-blue" />{t("evidenceObjects")}</span>
      </div>
    </section>
  );
}

function ActiveResearchLanes({ analytics, t }: { analytics: NonNullable<CorpusIndex["analytics"]>; t: Translator }) {
  const lanes = analytics.automation.parallel_lanes;
  return (
    <section className="command-card lanes-card">
      <div className="command-card-head">
        <div><p className="mw-eyebrow">{t("researchLanes")}</p><h3>{lanes.length} {t("parallelSearches")}</h3></div>
        <StatusBadge variant="supported">{t("organized")}</StatusBadge>
      </div>
      <div className="command-lanes">
        {lanes.map((lane, index) => (
          <div key={lane.id}>
            <span className={`lane-index lane-tone-${index % 4}`}>{String(index + 1).padStart(2, "0")}</span>
            <strong>{lane.id.replaceAll("-", " ")}</strong>
            <small>{lane.candidate_type}</small>
            <em>{index < 4 ? t("scanning") : t("scheduled")}</em>
          </div>
        ))}
      </div>
    </section>
  );
}

function EditorialPrinciple({ t }: { t: Translator }) {
  return (
    <section className="command-card editorial-card">
      <MoonWitnessAssetImage pack="editorial" file="svg/archive-dossier.svg" alt="" aria-hidden="true" />
      <div className="editorial-overlay">
        <p className="mw-eyebrow">{t("principle")}</p>
        <blockquote>{t("principleQuote")}</blockquote>
        <small>{t("sourcesFirst")}</small>
      </div>
    </section>
  );
}

function CoverageWidget({ obs, t }: { obs: Observatory; t: Translator }) {
  const canonical = obs.coverage_points.filter((point) => point.kind === "canonical").length;
  const candidate = obs.coverage_points.filter((point) => point.kind === "candidate").length;
  return (
    <section className="command-card coverage-card" id="map-widget">
      <div className="command-card-head">
        <div><p className="mw-eyebrow">{t("worldCoverage")}</p><h3>{obs.coverage_points.length} {t("mappedTraces")}</h3></div>
        <span>{canonical} {t("canonical")} · {candidate} {t("candidates")}</span>
      </div>
      <div className="coverage-asset-wrap">
        <MoonWitnessAssetImage pack="dashboard" file="widgets/world-map.svg" alt={t("worldCoverage")} />
        <div className="coverage-dots">
          {obs.coverage_points.slice(0, 18).map((point) => (
            <span
              key={point.id}
              className={point.kind === "canonical" ? "is-canonical" : "is-candidate"}
              style={{ left: `${((point.lon + 180) / 360) * 100}%`, top: `${((90 - point.lat) / 180) * 100}%` }}
              title={`${point.label} · ${point.region}`}
            />
          ))}
        </div>
      </div>
      <div className="chart-legend">
        <span><i className="legend-red" />{t("canonical")}</span>
        <span><i className="legend-amber" />{t("candidates")}</span>
      </div>
    </section>
  );
}

function DashboardAssetStrip({ t }: { t: Translator }) {
  const items = [
    ["dashboard", "widgets/evidence-timeline.svg", t("researchActivity")],
    ["data-viz", "charts/evidence-matrix.svg", t("claimMatrixTitle")],
    ["dashboard", "widgets/provenance-chain.svg", t("sourceLineageLabel")],
    ["dashboard", "widgets/correlation-insight.svg", t("comparativePerspectives")],
  ] as const;
  return (
    <div className="asset-strip">
      {items.map(([pack, file, label]) => (
        <div key={file}><MoonWitnessAssetImage pack={pack} file={file} alt="" aria-hidden="true" /><span>{label}</span></div>
      ))}
    </div>
  );
}

function FreshnessTimeline({ events, t }: { events: Observatory["freshness_events"]; t: Translator }) {
  return (
    <section className="obs-card">
      <div className="obs-title"><p className="mw-eyebrow">{t("freshness")}</p><h3>{t("recentReviewTimeline")}</h3></div>
      <div className="freshness-list">
        {events.slice(0, 12).map((event, index) => (
          <div key={event.type + event.id + event.date + index}>
            <span>{event.date.slice(0, 10)}</span><strong>{event.type.replaceAll("_", " ")}</strong>
            <small>{event.label} · {event.age_days} {t("daysAgo")}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function CrossRocksoul({ refs, t }: { refs: Observatory["cross_repo_refs"]; t: Translator }) {
  const domains = ["mftl", "rgbl", "legend", "superhero", "aws"];
  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title"><p className="mw-eyebrow">{t("crossRepository")}</p><h3>{t("linkedRepositories")}</h3></div>
      <div className="cross-grid">
        {domains.map((domain) => {
          const items = refs.filter((reference) => reference.domain === domain);
          return (
            <div key={domain}>
              <span>{domain.toUpperCase()}</span><strong>{items.length}</strong>
              {items.slice(0, 5).map((reference) => <small key={reference.ref}>{reference.ref}</small>)}
              {!items.length ? <small>{t("noCanonicalReference")}</small> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ResearchVelocity({ velocity, t }: { velocity: Observatory["research_velocity"]; t: Translator }) {
  const max = Math.max(1, ...velocity.map((item) => item.total));
  return (
    <section className="obs-card">
      <div className="obs-title"><p className="mw-eyebrow">{t("researchVelocity")}</p><h3>{t("corpusChangeRate")}</h3></div>
      <div className="velocity-chart">
        {velocity.slice(-14).map((item) => (
          <div key={item.date} title={`${item.date}: ${item.total} ${t("researchObjects")} `}>
            <i style={{ height: `${Math.max(8, (item.total / max) * 100)}%` }} /><span>{item.date.slice(5)}</span><strong>{item.total}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CommandCenter({ index, selectedRecord }: CommandCenterProps) {
  const { t } = useLocale();
  const analytics = index.analytics;
  const obs = analytics?.observatory;
  if (!analytics || !obs) return null;

  return (
    <section className="command-center" id="observatory">
      <div className="command-intro">
        <div><p className="mw-eyebrow">{t("researchDeskEyebrow")}</p><h2>{t("researchDeskTitle")}</h2></div>
        <p>{t("researchDeskDescription")}</p>
      </div>
      <div className="command-grid-top">
        <ResearchActivityPanel velocity={obs.research_velocity} t={t} />
        <ActiveResearchLanes analytics={analytics} t={t} />
        <EditorialPrinciple t={t} />
        <CoverageWidget obs={obs} t={t} />
      </div>
      <ResearchDivider label={t("traceLineage")} note={t("provenanceNote")} />
      <AtlasBand obs={obs} />
      <DashboardAssetStrip t={t} />
      <ResearchDivider label={t("claimCoverage")} note={t("coverageNote")} />
      <div className="observatory-grid command-observatory">
        <NarrativeDriftTimeline drift={obs.drift_records[0]} />
        <div id="matrix-focus" className="obs-span-2"><ClaimEvidenceMatrix records={index.records} /></div>
        <EvidenceCoverage records={index.records} />
        <BenchmarkGrid slots={obs.benchmark_slots} />
        <ResearchPipeline obs={obs} pipeline={analytics.candidate_pipeline} />
      </div>
      <ResearchDivider label={t("comparativeUnderstanding")} note={t("comparativeNote")} />
      <div className="observatory-grid command-observatory command-observatory-secondary">
        <ExploratoryInquiry conspiracy={obs.conspiracy} />
        <SourceLineage record={selectedRecord} />
        <FreshnessTimeline events={obs.freshness_events} t={t} />
        <CrossRocksoul refs={obs.cross_repo_refs} t={t} />
        <ObservatoryBars title={t("confidenceDistribution")} data={obs.confidence_distribution} />
        <ResearchVelocity velocity={obs.research_velocity} t={t} />
        <MetricBars title={t("epistemicStatus")} data={analytics.claim_epistemic} />
        <MetricBars title={t("evidenceStance")} data={analytics.evidence_stance} />
      </div>
    </section>
  );
}
