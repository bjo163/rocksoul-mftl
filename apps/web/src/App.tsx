import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MoonWitnessBrand, ThemeToggle } from "@rocksoul/ui";
import { Input } from "@rocksoul/ui/components/ui/input";
import { Button } from "@rocksoul/ui/components/ui/button";
import { AdminApp } from "./admin/AdminApp";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { SetupAdminView } from "./auth/SetupAdminView";
import { LoginView } from "./auth/LoginView";
import { RegisterView } from "./auth/RegisterView";
import { ForgotPasswordView } from "./auth/ForgotPasswordView";
import { ProfileView } from "./auth/ProfileView";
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

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, "");
  return cleaned === "" ? "/" : cleaned;
}

function usePathname() {
  const [pathname, setPathname] = useState<string>(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const next = normalizePath(to);
    if (normalizePath(window.location.pathname) !== next) {
      window.history.pushState({}, "", next);
    }
    setPathname(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return { pathname, navigate };
}

function HeaderAuthControls({ navigate }: { navigate: (to: string) => void }) {
  const { user, logout, isLoading } = useAuth();
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (isLoading) {
    return (
      <div className="nav-auth-skeleton" style={{ width: "80px", height: "32px", borderRadius: "4px", background: "#141717" }} />
    );
  }

  if (!user) {
    return (
      <div className="nav-auth-actions" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate("/login")}
          style={{
            height: "32px",
            padding: "0 10px",
            fontSize: "11px",
            fontFamily: '"IBM Plex Mono", monospace',
            color: "#e2e4e4",
            border: "1px solid #2a2d2d",
            background: "#090a0a",
            cursor: "pointer"
          }}
        >
          {isEn ? "Login" : "Masuk"}
        </Button>
        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={() => navigate("/register")}
          style={{
            height: "32px",
            padding: "0 10px",
            fontSize: "11px",
            fontFamily: '"IBM Plex Mono", monospace',
            color: "#fff",
            background: "#d1132a",
            border: "1px solid #b51428",
            cursor: "pointer"
          }}
        >
          {isEn ? "Register" : "Daftar"}
        </Button>
      </div>
    );
  }

  const initials = (user.subject || user.email || "US").slice(0, 2).toUpperCase();

  return (
    <div className="nav-user-menu" ref={menuRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          height: "34px",
          padding: "0 10px 0 4px",
          borderRadius: "999px",
          border: "1px solid #2f3434",
          background: "#0c0e0e",
          color: "#f2f1ec",
          cursor: "pointer"
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: "24px",
            height: "24px",
            borderRadius: "50%",
            background: "#d1132a",
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontSize: "10px",
            fontWeight: 700,
            fontFamily: '"IBM Plex Mono", monospace'
          }}
        >
          {initials}
        </span>
        <span style={{ fontSize: "11px", fontWeight: 600, maxWidth: "110px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {user.subject || user.email.split("@")[0]}
        </span>
        <span aria-hidden="true" style={{ fontSize: "9px", color: "#8e9292" }}>▾</span>
      </button>

      {menuOpen && (
        <div
          role="menu"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            width: "220px",
            background: "#0c0e0e",
            border: "1px solid #343838",
            borderRadius: "6px",
            boxShadow: "0 12px 28px rgba(0,0,0,0.65)",
            padding: "6px 0",
            zIndex: 100
          }}
        >
          <div style={{ padding: "8px 12px", borderBottom: "1px solid #202424", display: "grid", gap: "2px" }}>
            <strong style={{ fontSize: "12px", color: "#f2f1ec", overflow: "hidden", textOverflow: "ellipsis" }}>
              {user.subject || user.email}
            </strong>
            <small style={{ fontSize: "10px", color: "#8e9292", overflow: "hidden", textOverflow: "ellipsis" }}>
              {user.email}
            </small>
            <span style={{
              marginTop: "4px",
              display: "inline-block",
              width: "fit-content",
              padding: "1px 6px",
              borderRadius: "3px",
              fontSize: "9px",
              fontFamily: '"IBM Plex Mono", monospace',
              textTransform: "uppercase",
              background: "#1c1f1f",
              color: "#d1132a",
              border: "1px solid #3a2326"
            }}>
              {user.role}
            </span>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              navigate("/profile");
            }}
            style={{
              width: "100%",
              padding: "8px 12px",
              background: "transparent",
              border: 0,
              color: "#d4d7d7",
              fontSize: "12px",
              textAlign: "left",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}
          >
            <span>👤</span>
            <span>{isEn ? "My Profile" : "Profil Saya"}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              navigate("/admin");
            }}
            style={{
              width: "100%",
              padding: "8px 12px",
              background: "transparent",
              border: 0,
              color: "#d4d7d7",
              fontSize: "12px",
              textAlign: "left",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}
          >
            <span>🛡️</span>
            <span>{isEn ? "Admin Console" : "Konsol Admin"}</span>
          </button>

          <div style={{ height: "1px", background: "#202424", margin: "4px 0" }} />

          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setMenuOpen(false);
              await logout();
              navigate("/login");
            }}
            style={{
              width: "100%",
              padding: "8px 12px",
              background: "transparent",
              border: 0,
              color: "#f87171",
              fontSize: "12px",
              textAlign: "left",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}
          >
            <span>🚪</span>
            <span>{isEn ? "Sign Out" : "Keluar"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function AuthPageWrapper({
  navigate,
  children,
}: {
  navigate: (to: string) => void;
  children: React.ReactNode;
}) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#050606" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 24px",
          borderBottom: "1px solid #202424",
          background: "rgba(5, 6, 6, 0.94)",
        }}
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate("/");
          }}
          className="mftl-wordmark"
          style={{ textDecoration: "none" }}
        >
          <span aria-hidden="true">≡</span>
          <strong>MFTL</strong>
          <small>{isEn ? "BACK TO OBSERVATORY" : "KEMBALI KE OBSERVATORY"}</small>
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>{children}</main>
    </div>
  );
}

function PublicApp({ navigate }: { navigate: (to: string) => void }) {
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
          <div className="nav-utilities" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <LanguageSwitcher />
            <ThemeToggle />
            <HeaderAuthControls navigate={navigate} />
          </div>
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

function AppRoutes() {
  const { pathname, navigate } = usePathname();
  const { user, isLoading, setupRequired, setupChecking } = useAuth();
  const [bypassSetup, setBypassSetup] = useState(false);

  if (pathname === "/admin") {
    return <AdminApp />;
  }

  if (pathname === "/setup") {
    if (!setupChecking && !setupRequired) {
      return (
        <AuthPageWrapper navigate={navigate}>
          <LoginView
            onSuccess={() => navigate("/admin")}
            onNavigateRegister={() => navigate("/register")}
            onNavigateForgotPassword={() => navigate("/forgot-password")}
          />
        </AuthPageWrapper>
      );
    }
    return (
      <AuthPageWrapper navigate={navigate}>
        <SetupAdminView
          onSuccess={() => navigate("/admin")}
          onSkipToLogin={() => {
            setBypassSetup(true);
            navigate("/login");
          }}
        />
      </AuthPageWrapper>
    );
  }

  if (pathname === "/login") {
    if (!setupChecking && setupRequired && !bypassSetup) {
      return (
        <AuthPageWrapper navigate={navigate}>
          <SetupAdminView
            onSuccess={() => navigate("/admin")}
            onSkipToLogin={() => setBypassSetup(true)}
          />
        </AuthPageWrapper>
      );
    }
    return (
      <AuthPageWrapper navigate={navigate}>
        <LoginView
          onSuccess={() => navigate("/")}
          onNavigateRegister={() => navigate("/register")}
          onNavigateForgotPassword={() => navigate("/forgot-password")}
        />
      </AuthPageWrapper>
    );
  }

  if (pathname === "/register") {
    return (
      <AuthPageWrapper navigate={navigate}>
        <RegisterView
          onSuccess={() => navigate("/")}
          onNavigateLogin={() => navigate("/login")}
        />
      </AuthPageWrapper>
    );
  }

  if (pathname === "/forgot-password") {
    return (
      <AuthPageWrapper navigate={navigate}>
        <ForgotPasswordView
          onNavigateLogin={() => navigate("/login")}
        />
      </AuthPageWrapper>
    );
  }

  if (pathname === "/profile") {
    if (!isLoading && !user) {
      return (
        <AuthPageWrapper navigate={navigate}>
          <LoginView
            onSuccess={() => navigate("/profile")}
            onNavigateRegister={() => navigate("/register")}
            onNavigateForgotPassword={() => navigate("/forgot-password")}
          />
        </AuthPageWrapper>
      );
    }

    return (
      <AuthPageWrapper navigate={navigate}>
        <ProfileView onLogout={() => navigate("/login")} />
      </AuthPageWrapper>
    );
  }

  return <PublicApp navigate={navigate} />;
}

export function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
