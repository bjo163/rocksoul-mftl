import React from "react";
import type { CorpusRecord } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface ClaimEvidenceMatrixProps {
  records: CorpusRecord[];
}

export function ClaimEvidenceMatrix({ records }: ClaimEvidenceMatrixProps) {
  const { t } = useLocale();
  const rows = records.flatMap((record) =>
    record.detail.claims.map((claim) => {
      const edges = record.detail.evidence.filter((e) => e.target_id === claim.id);
      const count = (stances: string[]) => edges.filter((e) => stances.includes(e.stance)).length;
      return {
        record,
        claim,
        edges,
        supports: count(["supports"]),
        contradicts: count(["contradicts", "weakens", "counterevidence"]),
        context: count(["contextualizes"]),
        alternative: count(["alternative_explanation"]),
      };
    })
  );

  const totals = {
    support: rows.reduce((n, r) => n + r.supports, 0),
    counter: rows.reduce((n, r) => n + r.contradicts, 0),
    context: rows.reduce((n, r) => n + r.context, 0),
    alternatives: rows.reduce((n, r) => n + r.alternative, 0),
  };

  return (
    <section className="obs-card obs-span-2 matrix-feature">
      <div className="obs-title matrix-title">
        <div>
          <p className="mw-eyebrow">{t("claimMatrixEyebrow")}</p>
          <h3 id="evidence-matrix-title">{t("claimMatrixTitle")}</h3>
        </div>
        <div className="matrix-summary">
          <span>
            <strong>{totals.support}</strong> {t("support")}
          </span>
          <span>
            <strong>{totals.counter}</strong> {t("counterevidence")}
          </span>
          <span>
            <strong>{totals.context}</strong> {t("context")}
          </span>
          <span>
            <strong>{totals.alternatives}</strong> {t("alternatives")}
          </span>
        </div>
      </div>
      <div className="matrix-scroll">
        <table className="evidence-matrix" aria-labelledby="evidence-matrix-title">
          <thead>
            <tr>
              <th>{t("claim")}</th>
              <th>{t("epistemicStatus")}</th>
              <th>{t("support")}</th>
              <th>{t("counterevidence")}</th>
              <th>{t("context")}</th>
              <th>{t("alternatives")}</th>
              <th>{t("sourcesCount")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.claim.id}
                tabIndex={0}
                aria-label={`${r.claim.predicate ?? r.claim.id}: ${r.supports} ${t("support")}, ${r.contradicts} ${t("counterevidence")}, ${r.context} ${t("context")}, ${r.alternative} ${t("alternatives")}`}
              >
                <td>
                  <strong>{r.claim.predicate ?? r.claim.id}</strong>
                  <small>{r.record.title}</small>
                </td>
                <td>{r.claim.epistemic_status ?? "—"}</td>
                {[r.supports, r.contradicts, r.context, r.alternative].map((v, i) => (
                  <td key={i}>
                    <span className={`matrix-cell level-${Math.min(3, v)}`}>{v}</span>
                  </td>
                ))}
                <td>{new Set(r.edges.map((e) => e.source_id)).size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

