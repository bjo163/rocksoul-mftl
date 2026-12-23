import React from "react";
import type { Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";
import { ObservatoryBars } from "../common/ObservatoryBars";

export interface ResearchPipelineProps {
  obs: Observatory;
  pipeline: Record<string, number>;
}

export function ResearchPipeline({ obs, pipeline }: ResearchPipelineProps) {
  const { t } = useLocale();
  const stages = [
    [t("pipelineSearch"), t("pipelineSearchDetail")],
    [t("pipelineReview"), t("pipelineReviewDetail")],
    [t("pipelineCuration"), t("pipelineCurationDetail")],
    [t("pipelineCandidate"), t("pipelineCandidateDetail")],
    [t("pipelineCanonical"), t("pipelineCanonicalDetail")],
  ];

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("benchmarkPipelineEyebrow")}</p>
        <h3>{t("researchFromDiscovery")}</h3>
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
        <ObservatoryBars title={t("researchQueue")} data={pipeline} />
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

