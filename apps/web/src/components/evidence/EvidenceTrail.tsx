import React, { useEffect, useState } from "react";
import { Badge, MoonWitnessAssetImage } from "@rocksoul/ui";
import type { CorpusRecord } from "../../api/types";
import { useClaimChallenge } from "../../hooks/useClaimChallenge";

export interface EvidenceTrailProps {
  record: CorpusRecord;
}

function pct(value: number | null): string {
  return value == null ? "—" : `${Math.round(value * 100)}%`;
}

export function EvidenceTrail({ record }: EvidenceTrailProps) {
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(record.detail.claims[0]?.id ?? null);
  const { challenge, loading: challengeLoading, error: challengeError } = useClaimChallenge(selectedClaimId);

  useEffect(() => {
    setSelectedClaimId(record.detail.claims[0]?.id ?? null);
  }, [record.id, record.detail.claims]);

  const activeEvidence = selectedClaimId
    ? record.detail.evidence.filter((edge) => edge.target_id === selectedClaimId)
    : record.detail.evidence;

  const activeSourceIds = new Set(activeEvidence.map((edge) => edge.source_id));

  return (
    <section className="graph-panel" aria-labelledby="evidence-graph-title">
      <div className="panel-heading">
        <div>
          <p className="mw-eyebrow">GRAF SILSILAH RUJUKAN (PROVENANCE)</p>
          <h3 id="evidence-graph-title">Narasi Kisah → Klaim Inti → Bukti Rujukan → Sumber Primer</h3>
        </div>
        <Badge variant="unresolved">DESKRIPSI NARASI · BUKAN PENGHAKIMAN</Badge>
      </div>

      <div className="trail-grid">
        <div className="trail-column">
          <p className="trail-label">KISAH / SUBJEK</p>
          <div className="trail-node is-story">
            <MoonWitnessAssetImage pack="correlation-semantics" file="svg/node-story.svg" alt="" aria-hidden="true" />
            <strong>{record.title}</strong>
            <small>{record.id}</small>
          </div>
        </div>

        <div className="trail-column">
          <p className="trail-label">KLAIM TERIDENTIFIKASI</p>
          <div className="trail-stack">
            {record.detail.claims.length ? (
              record.detail.claims.map((claim) => (
                <button
                  key={claim.id}
                  type="button"
                  className={`trail-node trail-button ${selectedClaimId === claim.id ? "is-active" : ""}`}
                  onClick={() => setSelectedClaimId(claim.id)}
                  aria-pressed={selectedClaimId === claim.id}
                >
                  <MoonWitnessAssetImage
                    pack="correlation-semantics"
                    file="svg/node-claim.svg"
                    alt=""
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{claim.predicate ?? claim.id}</strong>
                    <small>{claim.epistemic_status ?? claim.object ?? claim.claim_type ?? claim.id}</small>
                  </span>
                </button>
              ))
            ) : (
              <p className="muted">Belum ada klaim atomik terlampir.</p>
            )}
          </div>
        </div>

        <div className="trail-column">
          <p className="trail-label">DATA & BUKTI PENDUKUNG</p>
          <div className="trail-stack">
            {activeEvidence.length ? (
              activeEvidence.map((edge) => (
                <div className="trail-node" key={edge.id}>
                  <MoonWitnessAssetImage
                    pack="correlation-semantics"
                    file="svg/node-evidence.svg"
                    alt=""
                    aria-hidden="true"
                  />
                  <span>
                    <strong>
                      {edge.stance} · {pct(edge.confidence)}
                    </strong>
                    <small>{edge.summary ?? edge.locator ?? edge.id}</small>
                  </span>
                </div>
              ))
            ) : (
              <p className="muted">Belum ada bukti terkait untuk klaim ini.</p>
            )}
          </div>
        </div>

        <div className="trail-column">
          <p className="trail-label">SUMBER RUJUKAN</p>
          <div className="trail-stack">
            {record.detail.sources.map((source) => (
              <a
                key={source.id}
                className={`trail-node trail-source ${activeSourceIds.has(source.id) ? "is-active" : ""}`}
                href={source.locator ?? undefined}
                target={source.locator ? "_blank" : undefined}
                rel={source.locator ? "noreferrer" : undefined}
              >
                <MoonWitnessAssetImage
                  pack="correlation-semantics"
                  file="svg/node-source.svg"
                  alt=""
                  aria-hidden="true"
                />
                <span>
                  <strong>{source.title}</strong>
                  <small>
                    {source.primary_source
                      ? "SUMBER PRIMER"
                      : source.authority ?? source.source_type ?? source.id}
                  </small>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="graph-text-equivalent">
        <strong>Penjelasan graf:</strong>{" "}
        {selectedClaimId
          ? `${selectedClaimId} memiliki ${activeEvidence.length} tautan bukti yang terhubung ke ${activeSourceIds.size} catatan sumber rujukan.`
          : `${record.id} memiliki ${record.detail.claims.length} klaim dan ${record.detail.evidence.length} tautan bukti.`}
      </div>

      {challengeLoading ? (
        <div className="challenge-panel" role="status">
          <div className="challenge-panel-status">
            <p className="mw-eyebrow">MEMUAT TELAAH KOMPARATIF…</p>
            <small>Mengambil parameter pembanding dan penjelasan alternatif untuk {selectedClaimId}.</small>
          </div>
        </div>
      ) : null}

      {!challengeLoading && challengeError ? (
        <div className="challenge-panel" role="status">
          <div className="challenge-panel-status">
            <p className="mw-eyebrow">TELAAH KOMPARATIF BELUM TERSEDIA</p>
            <small>Data tantangan klaim untuk {selectedClaimId} belum dapat dimuat pada sesi ini.</small>
          </div>
        </div>
      ) : null}

      {challenge ? (
        <div className="challenge-panel">
          <div>
            <p className="mw-eyebrow">PERSPEKTIF KOMPARATIF & PEMBANDING</p>
            <strong>
              {challenge.strongest_counterevidence?.summary ?? "Belum ada catatan pembanding eksplisit yang dicatat."}
            </strong>
          </div>
          <div>
            <p className="mw-eyebrow">ALTERNATIF PENJELASAN KONTEKSTUAL</p>
            <ul>
              {challenge.alternative_explanations.length ? (
                challenge.alternative_explanations.map((item) => <li key={item}>{item}</li>)
              ) : (
                <li>Tersedia dalam telaah lanjutan.</li>
              )}
            </ul>
          </div>
          <div>
            <p className="mw-eyebrow">PARAMETER PENGAYAAN BUKTI</p>
            <ul>
              {challenge.what_would_change_this.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <p className="challenge-guardrail">{challenge.guardrail}</p>
        </div>
      ) : null}
    </section>
  );
}

