import React from "react";
import type { CorpusRecord, Source } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface SourceLineageProps {
  record: CorpusRecord | null;
}

export function SourceLineage({ record }: SourceLineageProps) {
  const { t } = useLocale();
  if (!record) return null;

  const tier = (s: Source) =>
    s.primary_source || s.authority === "primary"
      ? t("primarySource")
      : s.authority === "academic" || s.authority === "institutional"
      ? t("academicReference")
      : t("contextualLiterature");

  return (
    <section className="obs-card">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("sourceLineageEyebrow")}</p>
        <h3>{record.title}</h3>
      </div>
      <div className="lineage-list">
        {record.detail.sources.map((s) => (
          <div key={s.id}>
            <span>{tier(s)}</span>
            <strong>{s.title}</strong>
            <small>
              {s.authority ?? s.source_type ?? t("sourceNotRecorded")} →{" "}
              {record.detail.claims.filter((c) => c.source_basis.includes(s.id)).length} {t("claimsLinked")}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

