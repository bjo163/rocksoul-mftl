import React from "react";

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
  const metricItems = [
    [counts.canonical_records, "REKOR KANONIKAL", "terverifikasi"],
    [counts.candidates, "KANDIDAT TELAAH", "dalam penelaahan"],
    [counts.claims, "KLAIM ATOMIK", "analisis konteks"],
    [counts.sources, "SUMBER PRIMER/SEKUNDER", "terdokumentasi"],
    [counts.evidence, "TAUTAN BUKTI", "terpetakan"],
    [benchmark, "CAKUPAN BENCHMARK", "aktif"],
  ] as const;

  return (
    <section className="hero-metrics" aria-label="Metrik Korpus Penelitian">
      {metricItems.map(([value, label, state]) => (
        <div key={String(label)}>
          <strong>{value}</strong>
          <span>{label}</span>
          <small>{state}</small>
        </div>
      ))}
      <div className="metric-mantra">
        <strong>
          KEARIFAN MANUSIA.
          <br />
          KEJERNIHAN SISTEM.
        </strong>
        <span>MENUJU PEMAHAMAN YANG LEBIH CERAH & BERIMBANG.</span>
      </div>
    </section>
  );
}

