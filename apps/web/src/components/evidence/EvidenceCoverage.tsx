import React from "react";
import type { CorpusRecord } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface EvidenceCoverageProps {
  records: CorpusRecord[];
}

export function EvidenceCoverage({ records }: EvidenceCoverageProps) {
  const { t } = useLocale();
  const claims = records.flatMap((r) =>
    r.detail.claims.map((c) => ({
      record: r,
      claim: c,
      edges: r.detail.evidence.filter((e) => e.target_id === c.id),
    }))
  );

  return (
    <section className="obs-card">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("evidenceCoverageEyebrow")}</p>
        <h3>{t("claimReferenceDensity")}</h3>
      </div>
      <div className="coverage-heat">
        {claims.map((x) => {
          const sources = new Set(x.edges.map((e) => e.source_id)).size;
          const diversity = new Set(x.edges.map((e) => e.stance)).size;
          const score = Math.min(4, sources + diversity);
          return (
            <div key={x.claim.id} className={`heat-row heat-${score}`}>
              <span>{x.claim.id.replace("CLAIM-", "")}</span>
              <i />
              <strong>
                {x.edges.length} {t("evidenceCount")} · {sources} {t("sourceCount")}
              </strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}

