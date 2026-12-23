import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";
import type { Observatory } from "../../api/types";

export interface AtlasBandProps {
  obs: Observatory;
}

export function AtlasBand({ obs }: AtlasBandProps) {
  const xy = (lat: number, lon: number) => ({
    left: `${((lon + 180) / 360) * 100}%`,
    top: `${((90 - lat) / 180) * 100}%`,
  });

  const regions = [...new Map(obs.coverage_points.map((p) => [p.region, p])).values()].slice(0, 10);

  return (
    <section className="atlas-band" id="map">
      <div className="atlas-head">
        <div>
          <p className="mw-eyebrow">P1 / ATLAS RISET PERADABAN DUNIA</p>
          <h3>Peta Titik Telaah Korpus</h3>
        </div>
        <p>
          Cakupan kanonikal dan kandidat telaah disajikan sebagai jejak riset global. Titik pusat wilayah digunakan ketika
          koordinat situs spesifik masih dalam tahap verifikasi rujukan.
        </p>
      </div>
      <div className="atlas-layout">
        <div className="atlas-map">
          <MoonWitnessAssetImage pack="dashboard" file="widgets/world-map.svg" alt="Peta Riset Dunia Rocksoul" />
          {obs.coverage_points.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`atlas-point is-${p.kind}`}
              style={xy(p.lat, p.lon)}
              title={`${p.label} · ${p.region}`}
              aria-label={`${p.label} (${p.region}) — ${p.kind}`}
            >
              <span />
            </button>
          ))}
          <div className="atlas-grid-overlay" />
        </div>
        <div className="atlas-regions">
          {regions.map((p, i) => (
            <div key={p.region}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <strong>{p.region}</strong>
              <small>cakupan {p.kind}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-red" />
          kanonikal
        </span>
        <span>
          <i className="legend-amber" />
          kandidat / cakupan kawasan
        </span>
      </div>
    </section>
  );
}

