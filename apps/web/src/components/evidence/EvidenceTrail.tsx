import React, { useEffect, useState } from "react";
import { MoonWitnessAssetImage, StatusBadge } from "@rocksoul/ui";
import { Button } from "@rocksoul/ui/components/ui/button";
import type { CorpusRecord } from "../../api/types";
import { useLocale } from "../../i18n/locale";
import { useClaimChallenge } from "../../hooks/useClaimChallenge";

export interface EvidenceTrailProps {
  record: CorpusRecord;
}

function pct(value: number | null): string {
  return value == null ? "—" : `${Math.round(value * 100)}%`;
}

export function EvidenceTrail({ record }: EvidenceTrailProps) {
  const { t } = useLocale();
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
          <p className="mw-eyebrow">{t("evidenceTrail")}</p>
          <h3 id="evidence-graph-title">{t("evidenceTrailTitle")}</h3>
        </div>
        <StatusBadge variant="unresolved">{t("descriptionNotVerdict")}</StatusBadge>
      </div>

      <div className="trail-grid">
        <div className="trail-column">
          <p className="trail-label">{t("storySubject")}</p>
          <div className="trail-node is-story">
            <MoonWitnessAssetImage pack="correlation-semantics" file="svg/node-story.svg" alt="" aria-hidden="true" />
            <strong>{record.title}</strong>
            <small>{record.id}</small>
          </div>
        </div>

        <div className="trail-column">
          <p className="trail-label">{t("identifiedClaims")}</p>
          <div className="trail-stack">
            {record.detail.claims.length ? (
              record.detail.claims.map((claim) => (
                <Button
                  key={claim.id}
                  type="button"
                  variant="ghost"
                  className={`trail-node trail-button h-auto whitespace-normal text-left normal-case tracking-normal ${selectedClaimId === claim.id ? "is-active" : ""}`}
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
                </Button>
              ))
            ) : (
              <p className="muted">{t("noAtomicClaims")}</p>
            )}
          </div>
        </div>

        <div className="trail-column">
          <p className="trail-label">{t("evidenceData")}</p>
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
              <p className="muted">{t("noEvidenceForClaim")}</p>
            )}
          </div>
        </div>

        <div className="trail-column">
          <p className="trail-label">{t("sourceReferencesTitle")}</p>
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
                      ? t("primarySource")
                      : source.authority ?? source.source_type ?? source.id}
                  </small>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="graph-text-equivalent">
        <strong>{t("graphExplanation")}</strong>{" "}
        {selectedClaimId
          ? `${selectedClaimId} · ${activeEvidence.length} ${t("evidenceEdges")} · ${activeSourceIds.size} ${t("sourceEntries")}.`
          : `${record.id} · ${record.detail.claims.length} ${t("atomicClaimsLabel")} · ${record.detail.evidence.length} ${t("evidenceEdges")}.`}
      </div>

      {challengeLoading ? (
        <div className="challenge-panel" role="status">
          <div className="challenge-panel-status">
            <p className="mw-eyebrow">{t("challengeLoading")}</p>
            <small>{t("challengeLoadingDetail")} {selectedClaimId}.</small>
          </div>
        </div>
      ) : null}

      {!challengeLoading && challengeError ? (
        <div className="challenge-panel" role="status">
          <div className="challenge-panel-status">
            <p className="mw-eyebrow">{t("challengeUnavailable")}</p>
            <small>{t("challengeUnavailableDetail")} {selectedClaimId}.</small>
          </div>
        </div>
      ) : null}

      {challenge ? (
        <div className="challenge-panel">
          <div>
            <p className="mw-eyebrow">{t("comparativePerspectives")}</p>
            <strong>
              {challenge.strongest_counterevidence?.summary ?? t("noExplicitCounterevidence")}
            </strong>
          </div>
          <div>
            <p className="mw-eyebrow">{t("contextualAlternatives")}</p>
            <ul>
              {challenge.alternative_explanations.length ? (
                challenge.alternative_explanations.map((item) => <li key={item}>{item}</li>)
              ) : (
                <li>{t("furtherReviewAvailable")}</li>
              )}
            </ul>
          </div>
          <div>
            <p className="mw-eyebrow">{t("evidenceEnrichment")}</p>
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

