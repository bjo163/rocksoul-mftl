import React, { useMemo, useState } from "react";
import { MoonWitnessBrand, ThemeToggle } from "@rocksoul/ui";
import { useCorpus } from "./hooks/useCorpus";
import { useRecordSearch } from "./hooks/useRecordSearch";
import { SectionNav } from "./components/common/SectionNav";
import { CinematicHero } from "./components/hero/CinematicHero";
import { HeroMetrics } from "./components/hero/HeroMetrics";
import { CommandCenter } from "./components/observatory/CommandCenter";
import { ArchiveExplorer } from "./components/records/ArchiveExplorer";
import { RecordDetail } from "./components/records/RecordDetail";
import { MethodStack } from "./components/records/MethodStack";

export function App() {
  const { index, loading, error } = useCorpus();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const records = index?.records;
  const visibleRecords = useRecordSearch(records, query);

  const selectedRecord = useMemo(() => {
    if (!index) return null;
    return visibleRecords.find((record) => record.id === selectedId) ?? visibleRecords[0] ?? null;
  }, [index, selectedId, visibleRecords]);

  const counts = index?.counts ?? {
    canonical_records: 0,
    candidates: 0,
    merged_candidates: 0,
    entities: 0,
    claims: 0,
    sources: 0,
    evidence: 0,
    families: 18,
    regions: 0,
    canonical_regions: {},
  };

  const benchmark = index?.analytics?.benchmark.target ?? 25;

  const handleSelectRecord = (id: string) => {
    setSelectedId(id);
    window.setTimeout(() => {
      document.getElementById("record-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  return (
    <div className="site-shell new-observatory-shell">
      <header>
        <nav className="top-nav command-nav" aria-label="Navigasi Atas">
          <a className="mftl-wordmark" href="#top" aria-label="Beranda MFTL">
            <span aria-hidden="true">≡</span>
            <strong>MFTL</strong>
            <small>OBSERVATORIUM TELAAH NARASI</small>
          </a>
          <div className="primary-nav" aria-label="Navigasi Utama">
            <a href="#explorer">Jelajahi</a>
            <a href="#observatory">Meja Riset</a>
            <a href="#benchmark">Benchmark</a>
            <a href="#map">Peta Sebaran</a>
            <a href="#conspiracy">Perspektif</a>
            <a href="#method">Metodologi</a>
          </div>
          <div className="nav-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari narasi, situs, klaim rujukan, sumber primer…"
              aria-label="Cari di MFTL"
            />
          </div>
          <ThemeToggle />
        </nav>
      </header>

      <main id="main-content">
        <CinematicHero />

        <HeroMetrics counts={counts} benchmark={benchmark} />

        <SectionNav />

        {loading ? (
          <div className="obs-card" role="status" style={{ padding: "36px", textAlign: "center", margin: "16px 0" }}>
            <p className="mw-eyebrow">MEMUAT KORPUS PENELITIAN…</p>
            <p className="obs-copy">Menghubungkan data observatorium dan rujukan kanonikal.</p>
          </div>
        ) : null}

        {error ? (
          <div className="obs-card" role="alert" style={{ padding: "36px", margin: "16px 0", borderColor: "var(--mw-brand-crimson)" }}>
            <p className="mw-eyebrow">INFORMASI SAMBUNGAN</p>
            <p className="obs-copy">Data korpus lokal sedang disinkronkan atau dalam pembaruan berkala.</p>
          </div>
        ) : null}

        {index ? <CommandCenter index={index} selectedRecord={selectedRecord} /> : null}

        <ArchiveExplorer
          records={visibleRecords}
          selectedId={selectedRecord?.id ?? null}
          onSelectRecord={handleSelectRecord}
          canonicalCount={counts.canonical_records}
          candidateCount={counts.candidates}
          entityCount={counts.entities}
        />

        {selectedRecord ? <RecordDetail record={selectedRecord} /> : null}

        <MethodStack />
      </main>

      <footer className="command-footer">
        <MoonWitnessBrand compact />
        <span>MFTL / OBSERVATORIUM PENELITIAN NARASI & HIKMAH</span>
        <span>BERPIJAK PADA MOONWITNESS × ROCKSOUL ASSETS v1.3</span>
        <span>TELAAH · VERIFIKASI · BANDINGKAN · TIMBANG SECARA SEIMBANG</span>
      </footer>
    </div>
  );
}
