import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";
import { Button } from "@rocksoul/ui/components/ui/button";
import type { Observatory } from "../../api/types";
import { useLocale } from "../../i18n/locale";

export interface AtlasBandProps {
  obs: Observatory;
}

export function AtlasBand({ obs }: AtlasBandProps) {
  const { t } = useLocale();
  const xy = (lat: number, lon: number) => ({
    left: `${((lon + 180) / 360) * 100}%`,
    top: `${((90 - lat) / 180) * 100}%`,
  });

  const regions = [...new Map(obs.coverage_points.map((p) => [p.region, p])).values()].slice(0, 10);

  return (
    <section className="atlas-band" id="map">
      <div className="atlas-head">
        <div>
          <p className="mw-eyebrow">{t("worldCoverage")}</p>
          <h3>{t("researchMapTitle")}</h3>
        </div>
        <p>{t("researchMapDescription")}</p>
      </div>
      <div className="atlas-layout">
        <div className="atlas-map">
          <MoonWitnessAssetImage pack="dashboard" file="widgets/world-map.svg" alt={t("worldMapAlt")} />
          {obs.coverage_points.map((p) => (
            <Button
              key={p.id}
              type="button"
              variant="ghost"
              size="icon-xs"
              className={`atlas-point is-${p.kind}`}
              style={xy(p.lat, p.lon)}
              title={`${p.label} · ${p.region}`}
              aria-label={`${p.label} (${p.region}) — ${p.kind}`}
            >
              <span />
            </Button>
          ))}
          <div className="atlas-grid-overlay" />
        </div>
        <div className="atlas-regions">
          {regions.map((p, i) => (
            <div key={p.region}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <strong>{p.region}</strong>
              <small>{t("coverageOf")} {p.kind}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-red" />
          {t("canonical")}
        </span>
        <span>
          <i className="legend-amber" />
          {t("candidates")} / {t("coverageOf")}
        </span>
      </div>
    </section>
  );
}

