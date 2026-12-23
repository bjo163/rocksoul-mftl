import React from "react";
import { Badge } from "@rocksoul/ui";
import type { CorpusRecord } from "../../api/types";

export interface ArchiveExplorerProps {
  records: CorpusRecord[];
  selectedId: string | null;
  onSelectRecord: (id: string) => void;
  canonicalCount: number;
  candidateCount: number;
  entityCount: number;
}

function pct(value: number | null): string {
  return value == null ? "—" : `${Math.round(value * 100)}%`;
}

function confidenceVariant(value: number | null) {
  if (value == null) return "neutral" as const;
  if (value >= 0.9) return "supported" as const;
  if (value >= 0.7) return "partial" as const;
  return "unresolved" as const;
}

export function ArchiveExplorer({
  records,
  selectedId,
  onSelectRecord,
  canonicalCount,
  candidateCount,
  entityCount,
}: ArchiveExplorerProps) {
  return (
    <section className="archive-explorer section" id="explorer">
      <div className="archive-heading">
        <div>
          <p className="mw-eyebrow">TELUSURI / KORPUS KISAH & NARASI KANONIKAL</p>
          <h2>
            BUKA
            <br />
            <span>ARSIP RISET.</span>
          </h2>
        </div>
        <div className="archive-heading-copy">
          <p>
            Telusuri rekaman kisah kanonikal dan telaah klaim, sumber primer, silsilah rujukan, transmisi narasi,
            serta perspektif pembanding secara berimbang.
          </p>
          <span>
            {canonicalCount} rekaman kanonikal · {candidateCount} kandidat telaah aktif · {entityCount} entitas
          </span>
        </div>
      </div>

      <div className="record-list dossier-list">
        {records.map((record) => (
          <button
            className={`record-row ${selectedId === record.id ? "is-selected" : ""}`}
            key={record.id}
            type="button"
            onClick={() => onSelectRecord(record.id)}
          >
            <span className="record-id">{record.id}</span>
            <span className="record-title">
              <strong>{record.title}</strong>
              <small>
                {record.family} / {record.record_type}
              </small>
            </span>
            <span>{record.region ?? "GLOBAL / TIDAK TERIKAT WILAYAH"}</span>
            <Badge variant={confidenceVariant(record.confidence)}>{pct(record.confidence)}</Badge>
          </button>
        ))}
        {!records.length ? <div className="empty-state">Tidak ada rekaman yang sesuai dengan pencarian ini.</div> : null}
      </div>
    </section>
  );
}

