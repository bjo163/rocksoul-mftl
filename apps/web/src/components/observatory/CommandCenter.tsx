import React from "react";
import { Badge, MoonWitnessAssetImage } from "@rocksoul/ui";
import type { CorpusIndex, CorpusRecord, Observatory } from "../../api/types";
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

export interface CommandCenterProps {
  index: CorpusIndex;
  selectedRecord: CorpusRecord | null;
}

function ResearchActivityPanel({ velocity }: { velocity: Observatory["research_velocity"] }) {
  const rows = velocity.slice(-10);
  const max = Math.max(1, ...rows.map((row) => row.total));

  return (
    <section className="command-card activity-card">
      <div className="command-card-head">
        <div>
          <p className="mw-eyebrow">AKTIVITAS PENELITIAN</p>
          <h3>Perkembangan Korpus Terkini</h3>
        </div>
        <span>{rows.length || 0} REKAMAN TERAKHIR</span>
      </div>
      <div className="activity-bars">
        {rows.length ? (
          rows.map((row) => (
            <div key={row.date} className="activity-column" title={`${row.date}: ${row.total} objek riset`}>
              <div className="activity-stack">
                <i style={{ height: `${Math.max(9, (row.total / max) * 100)}%` }} />
                <b style={{ height: `${Math.max(5, ((row.types.evidence ?? 0) / max) * 100)}%` }} />
              </div>
              <span>{row.date.slice(5)}</span>
            </div>
          ))
        ) : (
          <p className="muted">Riwayat penelaahan akan terus bertumbuh secara otomatis.</p>
        )}
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-red" />
          objek riset
        </span>
        <span>
          <i className="legend-blue" />
          bukti terkait
        </span>
      </div>
    </section>
  );
}

function ActiveResearchLanes({ analytics }: { analytics: NonNullable<CorpusIndex["analytics"]> }) {
  const lanes = analytics.automation.parallel_lanes;

  return (
    <section className="command-card lanes-card">
      <div className="command-card-head">
        <div>
          <p className="mw-eyebrow">JALUR PENELAAHAN AKTIF</p>
          <h3>{lanes.length} Penelusuran Paralel</h3>
        </div>
        <Badge variant="supported">TERORGANISIR</Badge>
      </div>
      <div className="command-lanes">
        {lanes.map((lane, index) => (
          <div key={lane.id}>
            <span className={`lane-index lane-tone-${index % 4}`}>{String(index + 1).padStart(2, "0")}</span>
            <strong>{lane.id.replaceAll("-", " ")}</strong>
            <small>{lane.candidate_type}</small>
            <em>{index < 4 ? "MEMINDAI" : "TERJADWAL"}</em>
          </div>
        ))}
      </div>
    </section>
  );
}

function EditorialPrinciple() {
  return (
    <section className="command-card editorial-card">
      <MoonWitnessAssetImage pack="editorial" file="svg/archive-dossier.svg" alt="" aria-hidden="true" />
      <div className="editorial-overlay">
        <p className="mw-eyebrow">PRINSIP PENELITIAN MFTL</p>
        <blockquote>“Klaim yang berbobot memerlukan bukti transparan dan keterbukaan perspektif.”</blockquote>
        <small>SUMBER DIUTAMAKAN · BUKTI DIVERIFIKASI</small>
      </div>
    </section>
  );
}

function CoverageWidget({ obs }: { obs: Observatory }) {
  const canonical = obs.coverage_points.filter((p) => p.kind === "canonical").length;
  const candidate = obs.coverage_points.filter((p) => p.kind === "candidate").length;

  return (
    <section className="command-card coverage-card" id="map-widget">
      <div className="command-card-head">
        <div>
          <p className="mw-eyebrow">CAKUPAN DUNIA</p>
          <h3>{obs.coverage_points.length} Jejak Terpetakan</h3>
        </div>
        <span>
          {canonical} kanonikal · {candidate} kandidat
        </span>
      </div>
      <div className="coverage-asset-wrap">
        <MoonWitnessAssetImage pack="dashboard" file="widgets/world-map.svg" alt="Peta cakupan dunia Rocksoul" />
        <div className="coverage-dots">
          {obs.coverage_points.slice(0, 18).map((p) => (
            <span
              key={p.id}
              className={p.kind === "canonical" ? "is-canonical" : "is-candidate"}
              style={{
                left: `${((p.lon + 180) / 360) * 100}%`,
                top: `${((90 - p.lat) / 180) * 100}%`,
              }}
              title={`${p.label} · ${p.region}`}
            />
          ))}
        </div>
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-red" />
          kanonikal
        </span>
        <span>
          <i className="legend-amber" />
          kandidat
        </span>
      </div>
    </section>
  );
}

function DashboardAssetStrip() {
  const items = [
    ["dashboard", "widgets/evidence-timeline.svg", "LINIMASA"],
    ["data-viz", "charts/evidence-matrix.svg", "MATRIKS"],
    ["dashboard", "widgets/provenance-chain.svg", "RANTAI SUMBER"],
    ["dashboard", "widgets/correlation-insight.svg", "KORELASI"],
  ] as const;

  return (
    <div className="asset-strip">
      {items.map(([pack, file, label]) => (
        <div key={file}>
          <MoonWitnessAssetImage pack={pack} file={file} alt="" aria-hidden="true" />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

function FreshnessTimeline({ events }: { events: Observatory["freshness_events"] }) {
  return (
    <section className="obs-card">
      <div className="obs-title">
        <p className="mw-eyebrow">P1 / KESEGARAN PEMBARUAN</p>
        <h3>Linimasa Aktivitas Telaah Terkini</h3>
      </div>
      <div className="freshness-list">
        {events.slice(0, 12).map((e, i) => (
          <div key={e.type + e.id + e.date + i}>
            <span>{e.date.slice(0, 10)}</span>
            <strong>{e.type.replaceAll("_", " ")}</strong>
            <small>
              {e.label} · {e.age_days} hari lalu
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

function CrossRocksoul({ refs }: { refs: Observatory["cross_repo_refs"] }) {
  const domains = ["mftl", "rgbl", "legend", "superhero", "aws"];

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">P2 / EKSPLORASI LINTAS DOMAIN ROCKSOUL</p>
        <h3>Rujukan Terhubung Antar-Repositori</h3>
      </div>
      <div className="cross-grid">
        {domains.map((domain) => {
          const items = refs.filter((r) => r.domain === domain);
          return (
            <div key={domain}>
              <span>{domain.toUpperCase()}</span>
              <strong>{items.length}</strong>
              {items.slice(0, 5).map((r) => (
                <small key={r.ref}>{r.ref}</small>
              ))}
              {!items.length ? <small>belum ada rujukan kanonikal</small> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ResearchVelocity({ velocity }: { velocity: Observatory["research_velocity"] }) {
  const max = Math.max(1, ...velocity.map((v) => v.total));

  return (
    <section className="obs-card">
      <div className="obs-title">
        <p className="mw-eyebrow">P2 / DINAMIKA PERTUMBUHAN RISET</p>
        <h3>Laju Penambahan Data Korpus</h3>
      </div>
      <div className="velocity-chart">
        {velocity.slice(-14).map((v) => (
          <div key={v.date} title={`${v.date}: ${v.total} objek riset`}>
            <i style={{ height: `${Math.max(8, (v.total / max) * 100)}%` }} />
            <span>{v.date.slice(5)}</span>
            <strong>{v.total}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CommandCenter({ index, selectedRecord }: CommandCenterProps) {
  const analytics = index.analytics;
  const obs = analytics?.observatory;
  if (!analytics || !obs) return null;

  return (
    <section className="command-center" id="observatory">
      <div className="command-intro">
        <div>
          <p className="mw-eyebrow">MFTL / MEJA TELAAH NARASI AKTIF</p>
          <h2>
            TELUSURI JEJAK KISAH.
            <br />
            <span>BUKA DOKUMENTASI BUKTI.</span>
          </h2>
        </div>
        <p>
          Setiap instrumen penelitian di bawah ini memilah dengan jelas antara narasi budaya, silsilah sumber, bukti pendukung,
          perspektif pembanding, dan tingkat keyakinan ilmiah. Menyajikan dialog berimbang antara konteks sejarah dan analisis bukti.
        </p>
      </div>

      <div className="command-grid-top">
        <ResearchActivityPanel velocity={obs.research_velocity} />
        <ActiveResearchLanes analytics={analytics} />
        <EditorialPrinciple />
        <CoverageWidget obs={obs} />
      </div>

      <ResearchDivider label="MENELUSURI JEJAK RUJUKAN" note="sumber rujukan → klaim inti → bukti pendukung → konteks pembanding" />
      <AtlasBand obs={obs} />
      <DashboardAssetStrip />
      <ResearchDivider label="MENGANALISIS KELENGKAPAN KLAIM" note="cakupan bukti, perspektif pembanding, transmisi teks, dan benchmark" />

      <div className="observatory-grid command-observatory">
        <NarrativeDriftTimeline drift={obs.drift_records[0]} />
        <div id="matrix-focus" className="obs-span-2">
          <ClaimEvidenceMatrix records={index.records} />
        </div>
        <EvidenceCoverage records={index.records} />
        <BenchmarkGrid slots={obs.benchmark_slots} />
        <ResearchPipeline obs={obs} pipeline={analytics.candidate_pipeline} />
      </div>

      <ResearchDivider label="MEMPERKAYA PEMAHAMAN KOMPARATIF" note="silsilah sumber, alternatif kontekstual, pembaruan, dan domain terkait" />

      <div className="observatory-grid command-observatory command-observatory-secondary">
        <ExploratoryInquiry conspiracy={obs.conspiracy} />
        <SourceLineage record={selectedRecord} />
        <FreshnessTimeline events={obs.freshness_events} />
        <CrossRocksoul refs={obs.cross_repo_refs} />
        <ObservatoryBars title="P2 / DISTRIBUSI KEYAKINAN RISET" data={obs.confidence_distribution} />
        <ResearchVelocity velocity={obs.research_velocity} />
        <MetricBars title="P2 / STATUS EPISTEMIK KLAIM" data={analytics.claim_epistemic} />
        <MetricBars title="P2 / KOMPOSISI POSISI BUKTI" data={analytics.evidence_stance} />
      </div>
    </section>
  );
}

