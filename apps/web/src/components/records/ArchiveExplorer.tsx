import React from "react";
import { StatusBadge } from "@rocksoul/ui";
import { Button } from "@rocksoul/ui/components/ui/button";
import type { CorpusRecord } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface ArchiveExplorerProps {
  records: CorpusRecord[];
  selectedId: string | null;
  onSelectRecord: (id: string) => void;
  canonicalCount: number;
  candidateCount: number;
  entityCount: number;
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

export function ArchiveExplorer({
  records,
  selectedId,
  onSelectRecord,
  canonicalCount,
  candidateCount,
  entityCount,
}: ArchiveExplorerProps) {
  const { t } = useLocale();
  return (
    <section className="archive-explorer section" id="explorer">
      <div className="archive-heading">
        <div>
          <p className="mw-eyebrow">{t("archiveEyebrow")}</p>
          <h2>{t("archiveTitle")}</h2>
        </div>
        <div className="archive-heading-copy">
          <p>{t("archiveDescription")}</p>
          <span>{canonicalCount} {t("canonical")} · {candidateCount} {t("activeCandidates")} · {entityCount} {t("entities")}</span>
        </div>
      </div>

      <div className="record-list dossier-list">
        {records.map((record) => (
          <Button
            variant="ghost"
            className={`record-row h-auto whitespace-normal text-left normal-case tracking-normal ${selectedId === record.id ? "is-selected" : ""}`}
            key={record.id}
            type="button"
            onClick={() => onSelectRecord(record.id)}
          >
            <span className="record-id">{record.id}</span>
            <span className="record-title">
              <strong>{record.title}</strong>
              <small>
                {record.family} / {record.record_type}
              </small>
            </span>
            <span>{record.region ?? t("globalRegion")}</span>
            <StatusBadge variant={confidenceVariant(record.confidence)}>{pct(record.confidence)}</StatusBadge>
          </Button>
        ))}
        {!records.length ? <div className="empty-state">{t("searchNoResults")}</div> : null}
      </div>
    </section>
  );
}

