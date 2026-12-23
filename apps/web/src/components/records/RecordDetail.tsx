import React from "react";
import { MoonWitnessAssetImage, StatusBadge } from "@rocksoul/ui";
import type { CorpusRecord } from "../../api/types";
import { useLocale } from "../../i18n/locale";
import { EvidenceTrail } from "../evidence/EvidenceTrail";

export interface RecordDetailProps {
  record: CorpusRecord;
}

function pct(value: number | null): string {
  return value == null ? "—" : `${Math.round(value * 100)}%`;
}

function confidenceVariant(value: number | null) {
  if (value == null) return "neutral" as const;
  if (value >= 0.9) return "supported" as const;
  if (value >= 0.7) return "partial" as const;
  return "unresolved" as const;
}

export function RecordDetail({ record }: RecordDetailProps) {
  const { t } = useLocale();
  const statusLabels: Record<string, string> = {
    discovered: t("statusDiscovered"),
    sourced: t("statusSourced"),
    reviewed: t("statusReviewed"),
    assessed: t("statusAssessed"),
    published: t("statusPublished"),
  };
  return (
    <section className="record-detail" id="record-detail" aria-labelledby="record-detail-title">
      <div className="detail-hero dossier-hero">
        <MoonWitnessAssetImage
          className="dossier-hero-art"
          pack="editorial"
          file="svg/archive-dossier.svg"
          alt=""
          aria-hidden="true"
        />
        <div className="dossier-hero-scrim" />
        <div className="dossier-hero-copy">
          <p className="mw-eyebrow">
            {record.family} / {record.record_type}
          </p>
          <h2 id="record-detail-title">{record.title}</h2>
          <p className="detail-summary">{record.detail.summary ?? t("canonicalRecordDefault")}</p>
          <span className="dossier-ref">{record.id}</span>
        </div>
        <div className="detail-meta dossier-meta">
          <StatusBadge variant={confidenceVariant(record.confidence)}>{t("confidence")} {pct(record.confidence)}</StatusBadge>
          <StatusBadge variant="neutral">{statusLabels[record.status] ?? record.status}</StatusBadge>
          <span>{record.region ?? t("globalRegion")}</span>
          {record.detail.earliest_attestation ? <span>{record.detail.earliest_attestation}</span> : null}
        </div>
      </div>

      <div className="detail-stats">
        <div>
          <strong>{record.detail.claims.length}</strong>
          <span>{t("atomicClaimsLabel")}</span>
        </div>
        <div>
          <strong>{record.detail.sources.length}</strong>
          <span>{t("sourceReferences")}</span>
        </div>
        <div>
          <strong>{record.detail.evidence.length}</strong>
          <span>{t("evidenceLinksLabel")}</span>
        </div>
        <div>
          <strong>{record.detail.entities.length}</strong>
          <span>{t("relatedEntitiesLabel")}</span>
        </div>
      </div>

      <EvidenceTrail record={record} />

      <div className="detail-columns">
        <section className="detail-card">
          <p className="mw-eyebrow">{t("narrativeContext")}</p>
          <p>{record.detail.long_description ?? record.detail.summary ?? t("longDescriptionMissing")}</p>
          {record.detail.tradition ? (
            <p className="muted">
              <strong>{t("originTradition")}</strong> {record.detail.tradition}
            </p>
          ) : null}
        </section>
        <section className="detail-card">
          <p className="mw-eyebrow">{t("relatedEntities")}</p>
          <div className="chip-list">
            {record.detail.entities.length ? (
              record.detail.entities.map((entity) => (
                <span className="entity-chip" key={entity.id}>
                  <strong>{entity.name}</strong>
                  <small>{entity.entity_type ?? entity.id}</small>
                </span>
              ))
            ) : (
              <span className="muted">{t("noLinkedEntities")}</span>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}

