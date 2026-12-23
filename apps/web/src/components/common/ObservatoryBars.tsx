import React from "react";

export interface ObservatoryBarsProps {
  title: string;
  data: Record<string, number>;
}

export function ObservatoryBars({ title, data }: ObservatoryBarsProps) {
  const rows = Object.entries(data);
  const max = Math.max(1, ...rows.map(([, v]) => v));

  return (
    <div className="obs-bars-card">
      <p className="mw-eyebrow">{title}</p>
      {rows.map(([k, v]) => (
        <div className="obs-bar-row" key={k}>
          <span>{k}</span>
          <i>
            <b style={{ width: `${Math.max(5, (v / max) * 100)}%` }} />
          </i>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}

