import React from "react";
import type { Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface ExploratoryInquiryProps {
  conspiracy: Observatory["conspiracy"];
}

export function ExploratoryInquiry({ conspiracy }: ExploratoryInquiryProps) {
  const { t } = useLocale();
  return (
    <section className="obs-card" id="conspiracy">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("exploratoryEyebrow")}</p>
        <h3>{t("narrativeInquiry")} {conspiracy.integrity_code}</h3>
      </div>
      <div className="conspiracy-flow">
        <span>{t("reportedClaim")}</span>
        <b>→</b>
        <span>{t("sourceLineageLabel")}</span>
        <b>→</b>
        <span>{t("supportingEvidence")}</span>
        <b>→</b>
        <span>{t("comparativePerspective")}</span>
        <b>→</b>
        <span>{t("alternativeExplanation")}</span>
      </div>
      <p className="obs-copy">
        {conspiracy.lane_active ? t("reviewLaneActive") : t("reviewLaneScheduled")} {t("repetitionNotTruth")}
      </p>
      <div className="mini-list">
        {conspiracy.staged_candidates.length ? (
          conspiracy.staged_candidates.map((c) => (
            <div key={c.id}>
              <strong>{c.name}</strong>
              <small>
                {c.status} · {c.region}
              </small>
            </div>
          ))
        ) : (
          <span className="muted">{t("noTopicsGrouped")}</span>
        )}
      </div>
    </section>
  );
}

