import React from "react";
import { useLocale } from "../../i18n/locale";

export interface HeroMetricsProps {
  counts: {
    canonical_records: number;
    candidates: number;
    claims: number;
    sources: number;
    evidence: number;
  };
  benchmark: number;
}

export function HeroMetrics({ counts, benchmark }: HeroMetricsProps) {
  const { t } = useLocale();
  const metricItems = [
    [counts.canonical_records, t("canonicalRecords"), t("reviewed")],
    [counts.candidates, t("candidates"), t("underReview")],
    [counts.claims, t("atomicClaims"), t("contextualAnalysis")],
    [counts.sources, t("sources"), t("documented")],
    [counts.evidence, t("evidenceLinks"), t("mapped")],
    [benchmark, t("benchmarkCoverage"), t("active")],
  ] as const;

  return (
    <section className="hero-metrics" aria-label={t("metricSection")}>
      {metricItems.map(([value, label, state]) => (
        <div key={String(label)}>
          <strong>{value}</strong>
          <span>{label}</span>
          <small>{state}</small>
        </div>
      ))}
      <div className="metric-mantra">
        <strong>{t("humanWisdom")}</strong>
        <span>{t("brighterTomorrow")}</span>
      </div>
    </section>
  );
}

