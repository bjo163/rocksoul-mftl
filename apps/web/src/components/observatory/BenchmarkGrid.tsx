import React from "react";
import type { Observatory } from "../../api/types";

export interface BenchmarkGridProps {
  slots: Observatory["benchmark_slots"];
}

export function BenchmarkGrid({ slots }: BenchmarkGridProps) {
  return (
    <section className="obs-card obs-span-2" id="benchmark">
      <div className="obs-title">
        <p className="mw-eyebrow">P0 / BENCHMARK KEDALAMAN EPISTEMIK 25</p>
        <h3>Cakupan Evaluasi & Batas Kehati-hatian</h3>
      </div>
      <div className="benchmark-grid">
        {slots.map((slot) => (
          <div className={`benchmark-slot is-${slot.status.replaceAll("_", "-")}`} key={slot.id}>
            <span>{slot.id}</span>
            <strong>{slot.failure_mode.replaceAll("_", " ")}</strong>
            <small>
              {slot.status} · {slot.ref}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

