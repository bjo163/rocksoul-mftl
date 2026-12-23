import React from "react";
import { useLocale } from "../../i18n/locale";

export interface MetricBarsProps {
  title: string;
  data: Record<string, number>;
}

export function MetricBars({ title, data }: MetricBarsProps) {
  const { t } = useLocale();
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(([, value]) => value));

  return (
    <section className="intel-card">
      <p className="mw-eyebrow">{title}</p>
      <div className="intel-bars">
        {rows.length ? (
          rows.map(([label, value]) => (
            <div className="intel-row" key={label}>
              <span>{label.replaceAll("_", " ")}</span>
              <i>
                <b style={{ width: `${Math.max(6, (value / max) * 100)}%` }} />
              </i>
              <strong>{value}</strong>
            </div>
          ))
        ) : (
          <span className="muted">{t("noData")}</span>
        )}
      </div>
    </section>
  );
}

