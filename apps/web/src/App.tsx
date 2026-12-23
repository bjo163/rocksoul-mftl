import React, { useMemo, useState } from "react";
import { MoonWitnessBrand, ThemeToggle } from "@rocksoul/ui";
import { Input } from "@rocksoul/ui/components/ui/input";
import { AdminApp } from "./admin/AdminApp";
import { LanguageSwitcher, useLocale } from "./i18n/locale";
import { useCorpus } from "./hooks/useCorpus";
import { useRecordSearch } from "./hooks/useRecordSearch";
import { SectionNav } from "./components/common/SectionNav";
import { CinematicHero } from "./components/hero/CinematicHero";
import { HeroMetrics } from "./components/hero/HeroMetrics";
import { CommandCenter } from "./components/observatory/CommandCenter";
import { ArchiveExplorer } from "./components/records/ArchiveExplorer";
import { RecordDetail } from "./components/records/RecordDetail";
import { MethodStack } from "./components/records/MethodStack";

function PublicApp() {
  const { index, loading, error } = useCorpus();
  const { t } = useLocale();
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
          <a className="mftl-wordmark" href="#top" aria-label={t("home")}>
            <span aria-hidden="true">≡</span>
            <strong>MFTL</strong>
            <small>{t("wordmarkDescriptor")}</small>
          </a>
          <div className="primary-nav" aria-label={t("topNavigation")}>
            <a href="#explorer">{t("navArchive")}</a>
            <a href="#observatory">{t("navResearch")}</a>
            <a href="#benchmark">{t("navBenchmark")}</a>
            <a href="#map">{t("navMap")}</a>
            <a href="#conspiracy">{t("navPerspectives")}</a>
            <a href="#method">{t("navMethod")}</a>
          </div>
          <div className="nav-search">
            <span aria-hidden="true">⌕</span>
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchLabel")}
            />
          </div>
          <LanguageSwitcher />
          <ThemeToggle />
        </nav>
      </header>

      <main id="main-content">
        <CinematicHero />

        <HeroMetrics counts={counts} benchmark={benchmark} />

        <SectionNav />

        {loading ? (
          <div className="obs-card" role="status" style={{ padding: "36px", textAlign: "center", margin: "16px 0" }}>
            <p className="mw-eyebrow">{t("loadingTitle")}</p>
            <p className="obs-copy">{t("loadingBody")}</p>
          </div>
        ) : null}

        {error ? (
          <div className="obs-card" role="alert" style={{ padding: "36px", margin: "16px 0", borderColor: "var(--mw-brand-crimson)" }}>
            <p className="mw-eyebrow">{t("connectionTitle")}</p>
            <p className="obs-copy">{t("connectionBody")}</p>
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
        <span>{t("footerDescription")}</span>
        <span>{t("footerAssets")}</span>
        <span>{t("footerMethod")}</span>
      </footer>
    </div>
  );
}

export function App() {
  return window.location.pathname.replace(/\/+$/, "") === "/admin" ? <AdminApp /> : <PublicApp />;
}
