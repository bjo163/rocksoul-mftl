import React from "react";
import { Badge } from "@rocksoul/ui";
import type { Observatory } from "../../api/types";

export interface NarrativeDriftTimelineProps {
  drift: Observatory["drift_records"][number] | undefined;
}

export function NarrativeDriftTimeline({ drift }: NarrativeDriftTimelineProps) {
  if (!drift) return <div className="obs-empty">Belum ada pemodelan transmisi narasi.</div>;

  const riskByTo = new Map(drift.drift_observations.map((o) => [o.to, o.risk]));

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">P0 / DINAMIKA TRANSMISI & EVOLUSI KONTEKS</p>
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
                <Badge variant="unresolved">{riskByTo.get(stage.id)}</Badge>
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

