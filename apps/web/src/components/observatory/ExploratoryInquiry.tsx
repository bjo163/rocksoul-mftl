import React from "react";
import type { Observatory } from "../../api/types";

export interface ExploratoryInquiryProps {
  conspiracy: Observatory["conspiracy"];
}

export function ExploratoryInquiry({ conspiracy }: ExploratoryInquiryProps) {
  return (
    <section className="obs-card" id="conspiracy">
      <div className="obs-title">
        <p className="mw-eyebrow">P1 / KAJIAN EKSPLORASI NARATIF TERBUKA</p>
        <h3>Jalur Penelaahan {conspiracy.integrity_code}</h3>
      </div>
      <div className="conspiracy-flow">
        <span>KLAIM TERDENGAR</span>
        <b>→</b>
        <span>SILSILAH SUMBER</span>
        <b>→</b>
        <span>BUKTI PROPONEN</span>
        <b>→</b>
        <span>PERSPEKTIF PEMBANDING</span>
        <b>→</b>
        <span>ALTERNATIF SOLUTIF</span>
      </div>
      <p className="obs-copy">
        {conspiracy.lane_active ? "Jalur telaah aktif." : "Jalur telaah dijadwalkan."}{" "}
        Popularitas atau pengulangan cerita tidak serta-merta menjadikannya fakta objektif; telaah berimbang dan sumber
        otentik menjaga kejernihan pemahaman.
      </p>
      <div className="mini-list">
        {conspiracy.staged_candidates.length ? (
          conspiracy.staged_candidates.map((c) => (
            <div key={c.id}>
              <strong>{c.name}</strong>
              <small>
                {c.status} · {c.region}
              </small>
            </div>
          ))
        ) : (
          <span className="muted">
            Belum ada topik khusus yang dikelompokkan — jalur eksplorasi tetap aktif dan terbuka.
          </span>
        )}
      </div>
    </section>
  );
}

