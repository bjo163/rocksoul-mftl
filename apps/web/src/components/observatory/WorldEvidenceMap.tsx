import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";
import { Button } from "@rocksoul/ui/components/ui/button";
import type { Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface WorldEvidenceMapProps {
  points: Observatory["coverage_points"];
}

export function WorldEvidenceMap({ points }: WorldEvidenceMapProps) {
  const { t } = useLocale();
  const xy = (lat: number, lon: number) => ({
    left: `${((lon + 180) / 360) * 100}%`,
    top: `${((90 - lat) / 180) * 100}%`,
  });

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">{t("worldCoverage")}</p>
        <h3>{t("researchMapTitle")}</h3>
      </div>
      <div className="world-map-canvas">
        <MoonWitnessAssetImage pack="data-viz" file="charts/geographic-heatmap.svg" alt="" aria-hidden="true" />
        {points.map((p) => (
          <Button
            key={p.id}
            type="button"
            variant="ghost"
            size="icon-xs"
            className={`map-point is-${p.kind}`}
            style={xy(p.lat, p.lon)}
            title={`${p.label} · ${p.region}`}
            aria-label={`${p.label} (${p.region}) — ${p.kind}`}
          >
            <span />
          </Button>
        ))}
      </div>
      <p className="map-note">{t("researchMapDescription")}</p>
    </section>
  );
}

