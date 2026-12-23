import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";
import type { Observatory } from "../../api/types";

export interface WorldEvidenceMapProps {
  points: Observatory["coverage_points"];
}

export function WorldEvidenceMap({ points }: WorldEvidenceMapProps) {
  const xy = (lat: number, lon: number) => ({
    left: `${((lon + 180) / 360) * 100}%`,
    top: `${((90 - lat) / 180) * 100}%`,
  });

  return (
    <section className="obs-card obs-span-2">
      <div className="obs-title">
        <p className="mw-eyebrow">P1 / PETA SEBARAN JEJAK NARASI DUNIA</p>
        <h3>Geografi Kanonikal & Kandidat Telaah</h3>
      </div>
      <div className="world-map-canvas">
        <MoonWitnessAssetImage pack="data-viz" file="charts/geographic-heatmap.svg" alt="" aria-hidden="true" />
        {points.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`map-point is-${p.kind}`}
            style={xy(p.lat, p.lon)}
            title={`${p.label} · ${p.region}`}
            aria-label={`${p.label} (${p.region}) — ${p.kind}`}
          >
            <span />
          </button>
        ))}
      </div>
      <p className="map-note">
        Titik pusat kawasan digunakan apabila koordinat presisi belum teridentifikasi; penanda menunjukkan cakupan telaah,
        bukan klaim situs arkeologis definitif.
      </p>
    </section>
  );
}

