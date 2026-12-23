import React from "react";
import type { Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface BenchmarkGridProps {
  slots: Observatory["benchmark_slots"];
}

export function BenchmarkGrid({ slots }: BenchmarkGridProps) {
  const { t } = useLocale();
  const statusLabel: Record<string, string> = {
    canonical: t("statusCanonical"),
    candidate: t("statusCandidate"),
    research_issue: t("statusResearchIssue"),
  };
  return (
    <section className="obs-card obs-span-2" id="benchmark">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("benchmarkEyebrow")}</p>
        <h3>{t("benchmarkTitle")}</h3>
      </div>
      <div className="benchmark-grid">
        {slots.map((slot) => (
          <div className={`benchmark-slot is-${slot.status.replaceAll("_", "-")}`} key={slot.id}>
            <span>{slot.id}</span>
            <strong>{slot.failure_mode.replaceAll("_", " ")}</strong>
            <small>
              {statusLabel[slot.status] ?? slot.status} · {slot.ref}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

