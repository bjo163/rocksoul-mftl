import React from "react";
import { StatusBadge } from "@rocksoul/ui";
import type { Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface NarrativeDriftTimelineProps {
  drift: Observatory["drift_records"][number] | undefined;
}

export function NarrativeDriftTimeline({ drift }: NarrativeDriftTimelineProps) {
  const { t } = useLocale();
  if (!drift) return <div className="obs-empty">{t("noDrift")}</div>;

  const riskByTo = new Map(drift.drift_observations.map((o) => [o.to, o.risk]));

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("narrativeDriftEyebrow")}</p>
        <h3>{drift.title}</h3>
      </div>
      <div className="drift-timeline">
        {drift.stages.map((stage, i) => (
          <React.Fragment key={stage.id}>
            <div className="drift-stage">
              <span>{String(i + 1).padStart(2, "0")}</span>
              <strong>{stage.layer.replaceAll("_", " ")}</strong>
              <small>{stage.ref}</small>
              <p>{stage.scope}</p>
              {riskByTo.get(stage.id) ? (
                <StatusBadge variant="unresolved">{riskByTo.get(stage.id)}</StatusBadge>
              ) : null}
            </div>
            {i < drift.stages.length - 1 ? <div className="drift-arrow">→</div> : null}
          </React.Fragment>
        ))}
      </div>
      <div className="guardrail-strip">
        {drift.guardrails.map((g) => (
          <span key={g}>{g}</span>
        ))}
      </div>
    </section>
  );
}

