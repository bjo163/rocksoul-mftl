import React from "react";
import type { CorpusRecord, Source } from "../../api/types";

export interface SourceLineageProps {
  record: CorpusRecord | null;
}

export function SourceLineage({ record }: SourceLineageProps) {
  if (!record) return null;

  const tier = (s: Source) =>
    s.primary_source || s.authority === "primary"
      ? "01 SUMBER PRIMER"
      : s.authority === "academic" || s.authority === "institutional"
      ? "02 RUJUKAN AKADEMIK"
      : "03 KONTEKS LITERATUR";

  return (
    <section className="obs-card">
      <div className="obs-title">
        <p className="mw-eyebrow">P1 / SILSILAH RUJUKAN SUMBER</p>
        <h3>{record.title}</h3>
      </div>
      <div className="lineage-list">
        {record.detail.sources.map((s) => (
          <div key={s.id}>
            <span>{tier(s)}</span>
            <strong>{s.title}</strong>
            <small>
              {s.authority ?? s.source_type ?? "tidak tercatat"} →{" "}
              {record.detail.claims.filter((c) => c.source_basis.includes(s.id)).length} klaim terkait
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

