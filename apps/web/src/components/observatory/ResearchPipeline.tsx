import React from "react";
import type { Observatory } from "../../api/types";
import { ObservatoryBars } from "../common/ObservatoryBars";

export interface ResearchPipelineProps {
  obs: Observatory;
  pipeline: Record<string, number>;
}

export function ResearchPipeline({ obs, pipeline }: ResearchPipelineProps) {
  const stages = [
    ["PENCARIAN", "7 jalur pemetaan"],
    ["PENELAAHAN", "peringkat & dedup"],
    ["KURASI", "telaah otomatis"],
    ["KANDIDAT", "kelengkapan sumber"],
    ["KANONIKAL", "verifikasi validasi"],
  ];

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">P0 / ALUR PENELITIAN BERTAHAP</p>
        <h3>Dari Penemuan Awal Menuju Verifikasi Kanonikal</h3>
      </div>
      <div className="pipeline-flow">
        {stages.map(([a, b], i) => (
          <React.Fragment key={a}>
            <div>
              <strong>{a}</strong>
              <small>{b}</small>
            </div>
            {i < stages.length - 1 ? <span>→</span> : null}
          </React.Fragment>
        ))}
      </div>
      <div className="pipeline-bottom">
        <ObservatoryBars title="STATUS KANDIDAT" data={pipeline} />
        <div className="queue-list">
          {obs.research_queue.slice(0, 8).map((q) => (
            <div key={q.id}>
              <span>{q.status}</span>
              <strong>{q.name}</strong>
              <small>
                {q.candidate_type} · {q.source_count} sumber rujukan
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

