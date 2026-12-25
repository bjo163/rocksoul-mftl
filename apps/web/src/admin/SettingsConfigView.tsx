import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@rocksoul/ui/components/ui/button";
import { Input } from "@rocksoul/ui/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@rocksoul/ui/components/ui/native-select";
import { Textarea } from "@rocksoul/ui/components/ui/textarea";
import { Badge } from "@rocksoul/ui/components/ui/badge";
import { adminApi, AdminApiError, type AdminSession, type MftlConfigFile } from "./client";
import { useLocale } from "../i18n/locale";

export interface SettingsConfigViewProps {
  session: AdminSession;
  onSaved?: () => void;
}

type ConfigCategory = "system" | "security" | "localization" | "branding" | "api";

const DEFAULT_FALLBACK_CONFIG: MftlConfigFile = {
  schemaVersion: "mftl.config.v1",
  system: {
    appName: "MFTL Canonical Story Observatory",
    name: "MFTL Canonical Story Observatory",
    environment: "development",
    domain: "STORY",
    maintenanceMode: false,
  },
  security: {
    allowSelfRegistration: true,
    defaultUserRole: "editor",
    passwordMinLength: 8,
    sessionTtlHours: 24,
    tokenHeader: "x-mftl-proxy-token",
  },
  localization: {
    defaultLocale: "id",
    supportedLocales: ["id", "en"],
    fallbackLocale: "id",
  },
  branding: {
    appName: "MFTL Admin & Observatory",
    applicationTitle: "MFTL Admin & Observatory",
    tagline: "Living Archive & Scholarly Observatory for the MFTL Tradition",
    theme: "auto",
    themeMode: "auto",
    primaryColor: "#6366f1",
    accentColor: "#6366f1",
  },
  api: {
    maxBodyBytes: 1048576,
    maxBodySize: "1MB",
    corsOrigins: ["http://localhost:5173", "http://127.0.0.1:5173"],
    corsAllowedOrigins: ["http://localhost:5173", "http://127.0.0.1:5173"],
    rateLimitPerMinute: 120,
  },
};

function normalizeConfig(incoming?: Partial<MftlConfigFile> | null): MftlConfigFile {
  const base = JSON.parse(JSON.stringify(DEFAULT_FALLBACK_CONFIG)) as MftlConfigFile;
  if (!incoming || typeof incoming !== "object") return base;

  return {
    schemaVersion: incoming.schemaVersion || base.schemaVersion,
    system: {
      appName: incoming.system?.appName || incoming.system?.name || base.system.appName,
      name: incoming.system?.name || incoming.system?.appName || base.system.name,
      environment: incoming.system?.environment || base.system.environment,
      domain: incoming.system?.domain || base.system.domain,
      maintenanceMode: Boolean(incoming.system?.maintenanceMode),
    },
    security: {
      allowSelfRegistration: incoming.security?.allowSelfRegistration ?? base.security.allowSelfRegistration,
      defaultUserRole: incoming.security?.defaultUserRole || base.security.defaultUserRole,
      passwordMinLength: Number(incoming.security?.passwordMinLength) || base.security.passwordMinLength,
      sessionTtlHours: Number(incoming.security?.sessionTtlHours) || base.security.sessionTtlHours,
      tokenHeader: incoming.security?.tokenHeader || base.security.tokenHeader,
    },
    localization: {
      defaultLocale: incoming.localization?.defaultLocale || base.localization.defaultLocale,
      supportedLocales: Array.isArray(incoming.localization?.supportedLocales) && incoming.localization.supportedLocales.length > 0
        ? incoming.localization.supportedLocales
        : base.localization.supportedLocales,
      fallbackLocale: incoming.localization?.fallbackLocale || base.localization.fallbackLocale,
    },
    branding: {
      appName: incoming.branding?.appName || incoming.branding?.applicationTitle || base.branding.appName,
      applicationTitle: incoming.branding?.applicationTitle || incoming.branding?.appName || base.branding.applicationTitle,
      tagline: incoming.branding?.tagline ?? base.branding.tagline,
      theme: incoming.branding?.theme || incoming.branding?.themeMode || base.branding.theme,
      themeMode: incoming.branding?.themeMode || incoming.branding?.theme || base.branding.themeMode,
      primaryColor: incoming.branding?.primaryColor || incoming.branding?.accentColor || base.branding.primaryColor,
      accentColor: incoming.branding?.accentColor || incoming.branding?.primaryColor || base.branding.accentColor,
    },
    api: {
      maxBodyBytes: Number(incoming.api?.maxBodyBytes) || base.api.maxBodyBytes,
      maxBodySize: incoming.api?.maxBodySize || (incoming.api?.maxBodyBytes ? `${Math.round(incoming.api.maxBodyBytes / (1024 * 1024))}MB` : base.api.maxBodySize),
      corsOrigins: Array.isArray(incoming.api?.corsOrigins)
        ? incoming.api.corsOrigins
        : Array.isArray(incoming.api?.corsAllowedOrigins)
        ? incoming.api.corsAllowedOrigins
        : base.api.corsOrigins,
      corsAllowedOrigins: Array.isArray(incoming.api?.corsAllowedOrigins)
        ? incoming.api.corsAllowedOrigins
        : Array.isArray(incoming.api?.corsOrigins)
        ? incoming.api.corsOrigins
        : base.api.corsAllowedOrigins,
      rateLimitPerMinute: Number(incoming.api?.rateLimitPerMinute) || base.api.rateLimitPerMinute,
    },
  };
}

interface DiffItem {
  path: string;
  label: string;
  oldVal: string;
  newVal: string;
}

function calculateDiff(initial: MftlConfigFile, current: MftlConfigFile): DiffItem[] {
  const diffs: DiffItem[] = [];

  const check = (path: string, label: string, a: unknown, b: unknown) => {
    const sA = JSON.stringify(a);
    const sB = JSON.stringify(b);
    if (sA !== sB) {
      diffs.push({
        path,
        label,
        oldVal: String(a ?? "-"),
        newVal: String(b ?? "-"),
      });
    }
  };

  check("system.appName", "Nama Aplikasi / App Name", initial.system.appName, current.system.appName);
  check("system.environment", "Environment", initial.system.environment, current.system.environment);
  check("system.domain", "Domain Sistem", initial.system.domain, current.system.domain);
  check("system.maintenanceMode", "Mode Pemeliharaan (Maintenance)", initial.system.maintenanceMode, current.system.maintenanceMode);

  check("security.allowSelfRegistration", "Registrasi Mandiri (Self-Registration)", initial.security.allowSelfRegistration, current.security.allowSelfRegistration);
  check("security.defaultUserRole", "Role Default Pengguna", initial.security.defaultUserRole, current.security.defaultUserRole);
  check("security.sessionTtlHours", "Masa Berlaku Sesi (Jam)", initial.security.sessionTtlHours, current.security.sessionTtlHours);
  check("security.passwordMinLength", "Panjang Sandi Minimum", initial.security.passwordMinLength, current.security.passwordMinLength);

  check("localization.defaultLocale", "Bahasa Default", initial.localization.defaultLocale, current.localization.defaultLocale);
  check("localization.supportedLocales", "Bahasa Didukung", initial.localization.supportedLocales.join(", "), current.localization.supportedLocales.join(", "));

  check("branding.applicationTitle", "Judul Aplikasi", initial.branding.applicationTitle, current.branding.applicationTitle);
  check("branding.tagline", "Tagline Aplikasi", initial.branding.tagline, current.branding.tagline);
  check("branding.themeMode", "Mode Tema", initial.branding.themeMode, current.branding.themeMode);
  check("branding.accentColor", "Warna Aksen", initial.branding.accentColor, current.branding.accentColor);

  check("api.maxBodySize", "Maksimal Ukuran Body", initial.api.maxBodySize, current.api.maxBodySize);
  check("api.rateLimitPerMinute", "Batas Permintaan / Menit", initial.api.rateLimitPerMinute, current.api.rateLimitPerMinute);
  check("api.corsAllowedOrigins", "CORS Allowed Origins", initial.api.corsAllowedOrigins?.join(", "), current.api.corsAllowedOrigins?.join(", "));

  return diffs;
}

export function SettingsConfigView({ session, onSaved }: SettingsConfigViewProps) {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [initialConfig, setInitialConfig] = useState<MftlConfigFile>(DEFAULT_FALLBACK_CONFIG);
  const [config, setConfig] = useState<MftlConfigFile>(DEFAULT_FALLBACK_CONFIG);
  const [editorMode, setEditorMode] = useState<"visual" | "json">("visual");
  const [activeCategory, setActiveCategory] = useState<ConfigCategory>("system");

  const [rawJsonText, setRawJsonText] = useState("");
  const [jsonSyntaxError, setJsonSyntaxError] = useState<string | null>(null);

  const [newOriginInput, setNewOriginInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Confirmation dialogs
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const isAdmin = session.roles.includes("admin");

  // Load config on mount
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setStatusMessage(null);
      try {
        const loaded = await adminApi.getConfigFile();
        if (!active) return;
        const normalized = normalizeConfig(loaded);
        setInitialConfig(normalized);
        setConfig(normalized);
        setRawJsonText(JSON.stringify(normalized, null, 2));
      } catch (err) {
        if (!active) return;
        console.warn("Failed to fetch config file, using fallback defaults:", err);
        const normalized = normalizeConfig(DEFAULT_FALLBACK_CONFIG);
        setInitialConfig(normalized);
        setConfig(normalized);
        setRawJsonText(JSON.stringify(normalized, null, 2));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  // Update raw JSON when switching to JSON mode
  const handleSwitchToMode = (mode: "visual" | "json") => {
    if (mode === "json") {
      setRawJsonText(JSON.stringify(config, null, 2));
      setJsonSyntaxError(null);
    } else {
      // Trying to switch back to visual from JSON
      try {
        const parsed = JSON.parse(rawJsonText);
        const normalized = normalizeConfig(parsed);
        setConfig(normalized);
        setJsonSyntaxError(null);
      } catch (err) {
        setJsonSyntaxError(err instanceof Error ? err.message : "Sintaks JSON tidak valid");
        return;
      }
    }
    setEditorMode(mode);
  };

  // Keep track of changes
  const diffs = useMemo(() => calculateDiff(initialConfig, config), [initialConfig, config]);
  const isDirty = diffs.length > 0;

  // Visual Form Field Updaters
  const updateSystem = <K extends keyof MftlConfigFile["system"]>(key: K, val: MftlConfigFile["system"][K]) => {
    setConfig((prev) => {
      const next = { ...prev, system: { ...prev.system, [key]: val } };
      if (key === "appName") next.system.name = String(val);
      if (key === "name") next.system.appName = String(val);
      return next;
    });
  };

  const updateSecurity = <K extends keyof MftlConfigFile["security"]>(key: K, val: MftlConfigFile["security"][K]) => {
    setConfig((prev) => ({
      ...prev,
      security: { ...prev.security, [key]: val },
    }));
  };

  const updateLocalization = <K extends keyof MftlConfigFile["localization"]>(key: K, val: MftlConfigFile["localization"][K]) => {
    setConfig((prev) => ({
      ...prev,
      localization: { ...prev.localization, [key]: val },
    }));
  };

  const toggleSupportedLocale = (loc: string) => {
    const current = config.localization.supportedLocales;
    let next: string[];
    if (current.includes(loc)) {
      if (current.length <= 1) return; // Must keep at least one
      next = current.filter((l) => l !== loc);
    } else {
      next = [...current, loc];
    }
    updateLocalization("supportedLocales", next);
  };

  const updateBranding = <K extends keyof MftlConfigFile["branding"]>(key: K, val: MftlConfigFile["branding"][K]) => {
    setConfig((prev) => {
      const next = { ...prev, branding: { ...prev.branding, [key]: val } };
      if (key === "applicationTitle") next.branding.appName = String(val);
      if (key === "appName") next.branding.applicationTitle = String(val);
      if (key === "themeMode") next.branding.theme = String(val);
      if (key === "theme") next.branding.themeMode = String(val);
      if (key === "accentColor") next.branding.primaryColor = String(val);
      if (key === "primaryColor") next.branding.accentColor = String(val);
      return next;
    });
  };

  const updateApi = <K extends keyof MftlConfigFile["api"]>(key: K, val: MftlConfigFile["api"][K]) => {
    setConfig((prev) => {
      const next = { ...prev, api: { ...prev.api, [key]: val } };
      if (key === "corsAllowedOrigins") next.api.corsOrigins = val as string[];
      if (key === "corsOrigins") next.api.corsAllowedOrigins = val as string[];
      return next;
    });
  };

  const addCorsOrigin = () => {
    const trimmed = newOriginInput.trim();
    if (!trimmed) return;
    const currentOrigins = config.api.corsAllowedOrigins || config.api.corsOrigins || [];
    if (!currentOrigins.includes(trimmed)) {
      updateApi("corsAllowedOrigins", [...currentOrigins, trimmed]);
    }
    setNewOriginInput("");
  };

  const removeCorsOrigin = (origin: string) => {
    const currentOrigins = config.api.corsAllowedOrigins || config.api.corsOrigins || [];
    updateApi("corsAllowedOrigins", currentOrigins.filter((o) => o !== origin));
  };

  // Save handler
  const handleInitiateSave = () => {
    if (editorMode === "json") {
      try {
        const parsed = JSON.parse(rawJsonText);
        const normalized = normalizeConfig(parsed);
        setConfig(normalized);
        setJsonSyntaxError(null);
      } catch (err) {
        setJsonSyntaxError(err instanceof Error ? err.message : "Sintaks JSON tidak valid sebelum menyimpan.");
        return;
      }
    }
    setShowSaveConfirm(true);
  };

  const handleExecuteSave = async () => {
    setShowSaveConfirm(false);
    setSaving(true);
    setStatusMessage(null);
    try {
      const payloadToSave: MftlConfigFile = {
        ...config,
        system: {
          ...config.system,
          name: config.system.appName || config.system.name || "MFTL Observatory",
        },
        branding: {
          ...config.branding,
          appName: config.branding.applicationTitle || config.branding.appName || "MFTL Observatory",
          theme: config.branding.themeMode || config.branding.theme || "auto",
          primaryColor: config.branding.accentColor || config.branding.primaryColor || "#6366f1",
        },
        api: {
          ...config.api,
          corsOrigins: config.api.corsAllowedOrigins || config.api.corsOrigins || [],
          corsAllowedOrigins: config.api.corsAllowedOrigins || config.api.corsOrigins || [],
        },
      };

      const result = await adminApi.saveConfigFile(payloadToSave);
      const normalized = normalizeConfig(result);
      setInitialConfig(normalized);
      setConfig(normalized);
      setRawJsonText(JSON.stringify(normalized, null, 2));
      setStatusMessage({
        type: "success",
        text: isEn ? "Configuration saved successfully." : "Konfigurasi mftl.config.json berhasil disimpan.",
      });
      onSaved?.();
    } catch (err) {
      const msg = err instanceof AdminApiError ? err.message : isEn ? "Failed to save configuration." : "Gagal menyimpan konfigurasi.";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  // Reset handler
  const handleExecuteReset = async () => {
    setShowResetConfirm(false);
    setSaving(true);
    setStatusMessage(null);
    try {
      const result = await adminApi.resetConfigFile();
      const normalized = normalizeConfig(result);
      setInitialConfig(normalized);
      setConfig(normalized);
      setRawJsonText(JSON.stringify(normalized, null, 2));
      setStatusMessage({
        type: "success",
        text: isEn ? "Configuration reset to defaults." : "Konfigurasi berhasil dikembalikan ke nilai default.",
      });
      onSaved?.();
    } catch (err) {
      const msg = err instanceof AdminApiError ? err.message : isEn ? "Failed to reset configuration." : "Gagal mereset konfigurasi.";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-workbench" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "400px" }}>
        <p className="admin-notice" role="status">
          {isEn ? "Loading system configuration..." : "Memuat berkas konfigurasi sistem..."}
        </p>
      </div>
    );
  }

  return (
    <div className="admin-config-container" style={{ display: "grid", gap: "16px" }}>
      {/* Top Header Bar */}
      <div className="admin-config-head" style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        padding: "16px",
        backgroundColor: "#090b0b",
        border: "1px solid #292d2d",
        borderRadius: "4px"
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 600, color: "#f2f1ec" }}>
              {isEn ? "System Configuration (mftl.config.json)" : "Konfigurasi Sistem (mftl.config.json)"}
            </h2>
            {/* Real-time Status Badge */}
            {isDirty ? (
              <Badge variant="outline" style={{ borderColor: "#d97706", color: "#fbbf24", backgroundColor: "#1e160a", fontSize: "10px" }}>
                ● {isEn ? "Unsaved changes" : "Ada perubahan belum disimpan"} ({diffs.length})
              </Badge>
            ) : (
              <Badge variant="outline" style={{ borderColor: "#166534", color: "#4ade80", backgroundColor: "#051f11", fontSize: "10px" }}>
                ✓ {isEn ? "Synchronized" : "Tersinkronisasi"}
              </Badge>
            )}
          </div>
          <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#858989" }}>
            {isEn
              ? "Centralized environment, authentication, branding, and API parameters."
              : "Setelan sentral lingkungan server, keamanan autentikasi, branding, dan jaringan API."}
          </p>
        </div>

        {/* View Mode Switch & Main Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <div style={{ display: "inline-flex", padding: "2px", backgroundColor: "#111414", border: "1px solid #282e2e", borderRadius: "4px" }}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleSwitchToMode("visual")}
              style={{
                height: "28px",
                padding: "0 10px",
                fontSize: "11px",
                backgroundColor: editorMode === "visual" ? "#222727" : "transparent",
                color: editorMode === "visual" ? "#fff" : "#888e8e"
              }}
            >
              {isEn ? "Visual Form" : "Form Visual"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleSwitchToMode("json")}
              style={{
                height: "28px",
                padding: "0 10px",
                fontSize: "11px",
                backgroundColor: editorMode === "json" ? "#222727" : "transparent",
                color: editorMode === "json" ? "#fff" : "#888e8e"
              }}
            >
              {isEn ? "Raw JSON" : "Editor JSON"}
            </Button>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="admin-button secondary"
            disabled={saving || !isAdmin}
            onClick={() => setShowResetConfirm(true)}
            title={!isAdmin ? (isEn ? "Requires Admin Role" : "Memerlukan Role Admin") : undefined}
          >
            {isEn ? "Reset to Default" : "Reset ke Default"}
          </Button>

          <Button
            type="button"
            variant="default"
            size="sm"
            className="admin-button primary"
            disabled={saving || !isDirty || !isAdmin}
            onClick={handleInitiateSave}
            title={!isAdmin ? (isEn ? "Requires Admin Role" : "Memerlukan Role Admin") : undefined}
          >
            {saving ? (isEn ? "Saving..." : "Menyimpan...") : (isEn ? "Save Configuration" : "Simpan Konfigurasi")}
          </Button>
        </div>
      </div>

      {/* Status Notice */}
      {statusMessage && (
        <div
          className={`admin-message ${statusMessage.type === "success" ? "success" : "error"}`}
          role={statusMessage.type === "error" ? "alert" : "status"}
          style={{ margin: 0 }}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Editor Content Area */}
      {editorMode === "visual" ? (
        <div className="admin-workbench" style={{ minHeight: "560px" }}>
          {/* Categories Sidebar */}
          <section className="admin-list-panel" style={{ maxWidth: "260px" }} aria-label="Kategori Konfigurasi">
            <div style={{ padding: "12px 14px", borderBottom: "1px solid #292d2d", fontSize: "11px", fontWeight: 700, color: "#a3a6a6", letterSpacing: "0.06em", textTransform: "uppercase" }}>
              {isEn ? "Configuration Groups" : "Grup Konfigurasi"}
            </div>
            <div className="admin-list" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "system"}
                className={`admin-row ${activeCategory === "system" ? "selected" : ""}`}
                onClick={() => setActiveCategory("system")}
                style={{ cursor: "pointer", border: 0, borderBottom: "1px solid #1c2020", background: "transparent" }}
              >
                <strong style={{ display: "block", color: activeCategory === "system" ? "#fff" : "#e0dfda" }}>
                  1. {isEn ? "System & Workspace" : "Sistem & Workspace"}
                </strong>
                <small style={{ color: "#747979" }}>{config.system.appName || "MFTL"} · {config.system.environment}</small>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "security"}
                className={`admin-row ${activeCategory === "security" ? "selected" : ""}`}
                onClick={() => setActiveCategory("security")}
                style={{ cursor: "pointer", border: 0, borderBottom: "1px solid #1c2020", background: "transparent" }}
              >
                <strong style={{ display: "block", color: activeCategory === "security" ? "#fff" : "#e0dfda" }}>
                  2. {isEn ? "Security & Accounts" : "Keamanan & Akun"}
                </strong>
                <small style={{ color: "#747979" }}>Role: {config.security.defaultUserRole} · {config.security.sessionTtlHours}h TTL</small>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "localization"}
                className={`admin-row ${activeCategory === "localization" ? "selected" : ""}`}
                onClick={() => setActiveCategory("localization")}
                style={{ cursor: "pointer", border: 0, borderBottom: "1px solid #1c2020", background: "transparent" }}
              >
                <strong style={{ display: "block", color: activeCategory === "localization" ? "#fff" : "#e0dfda" }}>
                  3. {isEn ? "Language & Locales" : "Bahasa & Lokalisasi"}
                </strong>
                <small style={{ color: "#747979" }}>Default: {config.localization.defaultLocale.toUpperCase()} ({config.localization.supportedLocales.join(", ")})</small>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "branding"}
                className={`admin-row ${activeCategory === "branding" ? "selected" : ""}`}
                onClick={() => setActiveCategory("branding")}
                style={{ cursor: "pointer", border: 0, borderBottom: "1px solid #1c2020", background: "transparent" }}
              >
                <strong style={{ display: "block", color: activeCategory === "branding" ? "#fff" : "#e0dfda" }}>
                  4. {isEn ? "Branding & Theme" : "Branding & Tema"}
                </strong>
                <small style={{ color: "#747979" }}>{config.branding.themeMode} · {config.branding.accentColor}</small>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === "api"}
                className={`admin-row ${activeCategory === "api" ? "selected" : ""}`}
                onClick={() => setActiveCategory("api")}
                style={{ cursor: "pointer", border: 0, borderBottom: "1px solid #1c2020", background: "transparent" }}
              >
                <strong style={{ display: "block", color: activeCategory === "api" ? "#fff" : "#e0dfda" }}>
                  5. {isEn ? "API & Network" : "API & Jaringan"}
                </strong>
                <small style={{ color: "#747979" }}>{config.api.rateLimitPerMinute} req/min · {config.api.maxBodySize}</small>
              </button>
            </div>
          </section>

          {/* Form Fields Panel */}
          <section className="admin-editor-panel" aria-label="Editor Form Konfigurasi">
            {/* Category: System & Workspace */}
            {activeCategory === "system" && (
              <div className="erp-form" style={{ display: "grid", gap: "16px" }}>
                <div style={{ borderBottom: "1px solid #252929", paddingBottom: "12px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#f2f1ec" }}>
                    {isEn ? "System & Workspace Settings" : "Setelan Sistem & Workspace"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#858989" }}>
                    {isEn ? "Configure the core application identification and operational environment." : "Konfigurasi identitas server aplikasi dan lingkungan operasional."}
                  </p>
                </div>

                <div className="erp-fields">
                  <label className="erp-field">
                    <span>{isEn ? "Application Name" : "Nama Aplikasi"} <em>*</em></span>
                    <Input
                      type="text"
                      value={config.system.appName || ""}
                      onChange={(e) => updateSystem("appName", e.target.value)}
                      placeholder="MFTL Canonical Story Observatory"
                    />
                  </label>

                  <label className="erp-field">
                    <span>{isEn ? "Environment" : "Lingkungan (Environment)"} <em>*</em></span>
                    <NativeSelect
                      value={config.system.environment}
                      onChange={(e) => updateSystem("environment", e.target.value)}
                    >
                      <NativeSelectOption value="development">development</NativeSelectOption>
                      <NativeSelectOption value="staging">staging</NativeSelectOption>
                      <NativeSelectOption value="production">production</NativeSelectOption>
                    </NativeSelect>
                  </label>

                  <label className="erp-field">
                    <span>{isEn ? "Canonical Domain" : "Domain Sistem / Host"} <em>*</em></span>
                    <Input
                      type="text"
                      value={config.system.domain || ""}
                      onChange={(e) => updateSystem("domain", e.target.value)}
                      placeholder="mftl.rocksoul.org"
                    />
                  </label>

                  <div className="erp-field" style={{ alignContent: "center", paddingTop: "8px" }}>
                    <span>{isEn ? "Maintenance Mode" : "Mode Pemeliharaan (Maintenance)"}</span>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "10px", marginTop: "8px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={config.system.maintenanceMode}
                        onChange={(e) => updateSystem("maintenanceMode", e.target.checked)}
                        style={{ width: "18px", height: "18px", accentColor: "#d1132a", cursor: "pointer" }}
                      />
                      <span style={{ fontSize: "12px", color: config.system.maintenanceMode ? "#ff9d9d" : "#9ca3af" }}>
                        {config.system.maintenanceMode
                          ? (isEn ? "Active (System is in Maintenance)" : "Aktif (Aplikasi dalam pemeliharaan)")
                          : (isEn ? "Disabled (Normal Operational)" : "Nonaktif (Operasional normal)")}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Category: Security & Accounts */}
            {activeCategory === "security" && (
              <div className="erp-form" style={{ display: "grid", gap: "16px" }}>
                <div style={{ borderBottom: "1px solid #252929", paddingBottom: "12px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#f2f1ec" }}>
                    {isEn ? "Security & Account Policies" : "Keamanan & Kebijakan Akun"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#858989" }}>
                    {isEn ? "Control user registration, default privileges, and session expiration." : "Atur hak akses pendaftaran mandiri pengguna, batas waktu sesi, dan kekuatan sandi."}
                  </p>
                </div>

                <div className="erp-fields">
                  <div className="erp-field">
                    <span>{isEn ? "Allow Self-Registration" : "Izinkan Registrasi Mandiri"}</span>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "10px", marginTop: "8px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={config.security.allowSelfRegistration}
                        onChange={(e) => updateSecurity("allowSelfRegistration", e.target.checked)}
                        style={{ width: "18px", height: "18px", accentColor: "#d1132a", cursor: "pointer" }}
                      />
                      <span style={{ fontSize: "12px", color: config.security.allowSelfRegistration ? "#67d39a" : "#9ca3af" }}>
                        {config.security.allowSelfRegistration
                          ? (isEn ? "Allowed (Users can register via /register)" : "Diizinkan (Pengguna baru dapat mendaftar mandiri)")
                          : (isEn ? "Restricted (Admin invite only)" : "Dibatasi (Hanya via undangan admin)")}
                      </span>
                    </label>
                  </div>

                  <label className="erp-field">
                    <span>{isEn ? "Default User Role" : "Role Default Pengguna Baru"} <em>*</em></span>
                    <NativeSelect
                      value={config.security.defaultUserRole}
                      onChange={(e) => updateSecurity("defaultUserRole", e.target.value)}
                    >
                      <NativeSelectOption value="editor">editor (Dapat membuat draft)</NativeSelectOption>
                      <NativeSelectOption value="reviewer">reviewer (Dapat mereview & mengekspor)</NativeSelectOption>
                      <NativeSelectOption value="admin">admin (Akses penuh sistem)</NativeSelectOption>
                    </NativeSelect>
                  </label>

                  <label className="erp-field">
                    <span>{isEn ? "Session TTL (Hours)" : "Masa Berlaku Sesi (Jam)"} <em>*</em></span>
                    <Input
                      type="number"
                      min={1}
                      max={720}
                      value={config.security.sessionTtlHours}
                      onChange={(e) => updateSecurity("sessionTtlHours", parseInt(e.target.value, 10) || 1)}
                    />
                    <small style={{ color: "#747979", fontSize: "10px" }}>
                      {isEn ? "Tokens expire after this duration" : "Token autentikasi akan kedaluwarsa setelah jam ini"}
                    </small>
                  </label>

                  <label className="erp-field">
                    <span>{isEn ? "Password Minimum Length" : "Panjang Minimum Kata Sandi"} <em>*</em></span>
                    <Input
                      type="number"
                      min={6}
                      max={64}
                      value={config.security.passwordMinLength}
                      onChange={(e) => updateSecurity("passwordMinLength", parseInt(e.target.value, 10) || 8)}
                    />
                    <small style={{ color: "#747979", fontSize: "10px" }}>
                      {isEn ? "Enforced during registration and password reset" : "Diterapkan saat pendaftaran dan ubah sandi"}
                    </small>
                  </label>
                </div>
              </div>
            )}

            {/* Category: Localization */}
            {activeCategory === "localization" && (
              <div className="erp-form" style={{ display: "grid", gap: "16px" }}>
                <div style={{ borderBottom: "1px solid #252929", paddingBottom: "12px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#f2f1ec" }}>
                    {isEn ? "Localization & Regional Language" : "Bahasa & Lokalisasi"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#858989" }}>
                    {isEn ? "Set default language and enabled locales across the observatory UI." : "Atur bahasa default dan daftar bahasa yang diaktifkan di antarmuka."}
                  </p>
                </div>

                <div className="erp-fields">
                  <label className="erp-field">
                    <span>{isEn ? "Default Application Locale" : "Bahasa Utama Sistem"} <em>*</em></span>
                    <NativeSelect
                      value={config.localization.defaultLocale}
                      onChange={(e) => updateLocalization("defaultLocale", e.target.value)}
                    >
                      <NativeSelectOption value="id">Bahasa Indonesia (id)</NativeSelectOption>
                      <NativeSelectOption value="en">English (en)</NativeSelectOption>
                    </NativeSelect>
                  </label>

                  <div className="erp-field">
                    <span>{isEn ? "Supported Locales (Click to Toggle)" : "Bahasa yang Didukung (Klik untuk Aktif/Nonaktif)"}</span>
                    <div style={{ display: "flex", gap: "8px", marginTop: "6px", flexWrap: "wrap" }}>
                      {["id", "en"].map((loc) => {
                        const isSupported = config.localization.supportedLocales.includes(loc);
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => toggleSupportedLocale(loc)}
                            style={{
                              padding: "6px 14px",
                              borderRadius: "4px",
                              border: `1px solid ${isSupported ? "#b51428" : "#343838"}`,
                              backgroundColor: isSupported ? "#1f0f12" : "#0c0e0e",
                              color: isSupported ? "#fff" : "#747979",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px"
                            }}
                          >
                            <span>{loc === "id" ? "🇮🇩 Indonesia (id)" : "🇬🇧 English (en)"}</span>
                            {isSupported ? (
                              <span style={{ color: "#4ade80", fontSize: "10px" }}>✓</span>
                            ) : (
                              <span style={{ color: "#888", fontSize: "10px" }}>+</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Category: Branding & Theme */}
            {activeCategory === "branding" && (
              <div className="erp-form" style={{ display: "grid", gap: "16px" }}>
                <div style={{ borderBottom: "1px solid #252929", paddingBottom: "12px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#f2f1ec" }}>
                    {isEn ? "Branding & Visual Theme" : "Branding & Visual Tema"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#858989" }}>
                    {isEn ? "Customize the observatory titles, header tagline, and theme accent colors." : "Sesuaikan nama tampilan aplikasi, tagline header, dan palet aksen visual."}
                  </p>
                </div>

                <div className="erp-fields">
                  <label className="erp-field">
                    <span>{isEn ? "Application Title" : "Judul Utama Aplikasi"} <em>*</em></span>
                    <Input
                      type="text"
                      value={config.branding.applicationTitle || config.branding.appName || ""}
                      onChange={(e) => updateBranding("applicationTitle", e.target.value)}
                      placeholder="MFTL Canonical Story Observatory"
                    />
                  </label>

                  <label className="erp-field">
                    <span>{isEn ? "Theme Mode" : "Mode Tema Default"} <em>*</em></span>
                    <NativeSelect
                      value={config.branding.themeMode || config.branding.theme || "auto"}
                      onChange={(e) => updateBranding("themeMode", e.target.value)}
                    >
                      <NativeSelectOption value="auto">{isEn ? "Auto (System Sync)" : "Auto (Ikuti Sistem Pengguna)"}</NativeSelectOption>
                      <NativeSelectOption value="dark">{isEn ? "Dark (Deep Void)" : "Gelap / Dark Mode"}</NativeSelectOption>
                      <NativeSelectOption value="light">{isEn ? "Light" : "Terang / Light Mode"}</NativeSelectOption>
                    </NativeSelect>
                  </label>

                  <label className="erp-field" style={{ gridColumn: "1 / -1" }}>
                    <span>{isEn ? "Tagline / Subtitle" : "Tagline / Deskripsi Singkat"}</span>
                    <Input
                      type="text"
                      value={config.branding.tagline || ""}
                      onChange={(e) => updateBranding("tagline", e.target.value)}
                      placeholder="Living Archive & Scholarly Observatory for the MFTL Tradition"
                    />
                  </label>

                  <div className="erp-field" style={{ gridColumn: "1 / -1" }}>
                    <span>{isEn ? "Accent Color & Live Preview" : "Warna Aksen & Pratinjau Langsung"}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "6px" }}>
                      <input
                        type="color"
                        value={config.branding.accentColor || config.branding.primaryColor || "#6366f1"}
                        onChange={(e) => updateBranding("accentColor", e.target.value)}
                        style={{
                          width: "42px",
                          height: "36px",
                          padding: "2px",
                          border: "1px solid #343838",
                          borderRadius: "4px",
                          backgroundColor: "#0c0e0e",
                          cursor: "pointer"
                        }}
                      />
                      <Input
                        type="text"
                        value={config.branding.accentColor || config.branding.primaryColor || "#6366f1"}
                        onChange={(e) => updateBranding("accentColor", e.target.value)}
                        style={{ maxWidth: "160px" }}
                        placeholder="#6366f1"
                      />
                      {/* Live Preview Box */}
                      <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "6px 14px",
                        borderRadius: "4px",
                        backgroundColor: "#111414",
                        border: `1px solid ${config.branding.accentColor || "#6366f1"}`
                      }}>
                        <div style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: "50%",
                          backgroundColor: config.branding.accentColor || "#6366f1"
                        }} />
                        <span style={{ fontSize: "11px", color: "#f2f1ec", fontWeight: 600 }}>
                          {isEn ? "Preview Accent" : "Pratinjau Aksen"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Category: API & Network */}
            {activeCategory === "api" && (
              <div className="erp-form" style={{ display: "grid", gap: "16px" }}>
                <div style={{ borderBottom: "1px solid #252929", paddingBottom: "12px" }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#f2f1ec" }}>
                    {isEn ? "API & Network Guardrails" : "API & Pembatas Jaringan"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#858989" }}>
                    {isEn ? "Configure request payload size limits, rate limiting, and CORS origins." : "Atur batas ukuran body permintaan, laju request per menit, dan daftar origin CORS."}
                  </p>
                </div>

                <div className="erp-fields">
                  <label className="erp-field">
                    <span>{isEn ? "Max Body Size" : "Maksimal Ukuran Body"} <em>*</em></span>
                    <Input
                      type="text"
                      value={config.api.maxBodySize || "1MB"}
                      onChange={(e) => updateApi("maxBodySize", e.target.value)}
                      placeholder="1MB / 10MB"
                    />
                    <small style={{ color: "#747979", fontSize: "10px" }}>
                      Bytes: {config.api.maxBodyBytes || 1048576} B
                    </small>
                  </label>

                  <label className="erp-field">
                    <span>{isEn ? "Rate Limit per Minute" : "Batas Request per Menit"} <em>*</em></span>
                    <Input
                      type="number"
                      min={10}
                      max={6000}
                      value={config.api.rateLimitPerMinute}
                      onChange={(e) => updateApi("rateLimitPerMinute", parseInt(e.target.value, 10) || 120)}
                    />
                  </label>

                  <div className="erp-field" style={{ gridColumn: "1 / -1" }}>
                    <span>{isEn ? "CORS Allowed Origins" : "Daftar Domain CORS yang Diizinkan"}</span>
                    <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
                      <Input
                        type="url"
                        value={newOriginInput}
                        onChange={(e) => setNewOriginInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCorsOrigin();
                          }
                        }}
                        placeholder="https://app.domain.org"
                        style={{ flex: 1 }}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={addCorsOrigin}
                        disabled={!newOriginInput.trim()}
                      >
                        {isEn ? "Add Origin" : "Tambah Origin"}
                      </Button>
                    </div>

                    {/* Origin Badges List */}
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px" }}>
                      {(config.api.corsAllowedOrigins || config.api.corsOrigins || []).map((origin) => (
                        <span
                          key={origin}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 8px",
                            borderRadius: "3px",
                            backgroundColor: "#111414",
                            border: "1px solid #343838",
                            fontSize: "11px",
                            color: "#d9e4dc"
                          }}
                        >
                          <code>{origin}</code>
                          <button
                            type="button"
                            onClick={() => removeCorsOrigin(origin)}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#ff8080",
                              cursor: "pointer",
                              padding: "0 2px",
                              fontWeight: "bold"
                            }}
                            title={isEn ? "Remove Origin" : "Hapus Origin"}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* RAW JSON Editor Mode */
        <div style={{
          backgroundColor: "#090b0b",
          border: "1px solid #292d2d",
          borderRadius: "4px",
          padding: "16px",
          display: "grid",
          gap: "12px"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "11px", color: "#a3a6a6", fontFamily: '"IBM Plex Mono", monospace', textTransform: "uppercase" }}>
              {isEn ? "Raw JSON Configuration Editor" : "Editor Konfigurasi JSON Langsung"}
            </span>
            {jsonSyntaxError && (
              <Badge variant="destructive" style={{ fontSize: "10px" }}>
                ⚠ {jsonSyntaxError}
              </Badge>
            )}
          </div>

          <label className="admin-payload-label" style={{ margin: 0 }}>
            <Textarea
              value={rawJsonText}
              onChange={(e) => {
                const text = e.target.value;
                setRawJsonText(text);
                try {
                  const parsed = JSON.parse(text);
                  const normalized = normalizeConfig(parsed);
                  setConfig(normalized);
                  setJsonSyntaxError(null);
                } catch (err) {
                  setJsonSyntaxError(err instanceof Error ? err.message : "Sintaks JSON tidak valid");
                }
              }}
              style={{
                fontFamily: '"IBM Plex Mono", monospace',
                fontSize: "12px",
                lineHeight: "1.6",
                minHeight: "480px",
                backgroundColor: "#050707",
                borderColor: jsonSyntaxError ? "#b51428" : "#282e2e"
              }}
              spellCheck={false}
            />
          </label>
        </div>
      )}

      {/* Save Diff Confirmation Dialog Modal */}
      {showSaveConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-diff-dialog-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(2px)",
            display: "grid",
            placeContent: "center",
            padding: "16px"
          }}
        >
          <div style={{
            width: "min(600px, 92vw)",
            backgroundColor: "#0c0e0e",
            border: "1px solid #343838",
            borderRadius: "6px",
            padding: "24px",
            boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)"
          }}>
            <h3 id="save-diff-dialog-title" style={{ margin: "0 0 8px", fontSize: "18px", color: "#f2f1ec", fontWeight: 600 }}>
              {isEn ? "Confirm Configuration Changes" : "Konfirmasi Perubahan Konfigurasi"}
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#9ca3af" }}>
              {isEn
                ? "Review the detected changes before updating mftl.config.json:"
                : "Tinjau perubahan berikut sebelum menerapkan ke mftl.config.json:"}
            </p>

            <div style={{
              maxHeight: "260px",
              overflowY: "auto",
              backgroundColor: "#060808",
              border: "1px solid #202424",
              borderRadius: "4px",
              padding: "10px",
              marginBottom: "16px",
              display: "grid",
              gap: "8px"
            }}>
              {diffs.length === 0 ? (
                <p style={{ margin: 0, fontSize: "12px", color: "#888" }}>
                  {isEn ? "No parameter changes detected." : "Tidak ada perubahan parameter yang terdeteksi."}
                </p>
              ) : (
                diffs.map((d) => (
                  <div key={d.path} style={{ fontSize: "11px", borderBottom: "1px solid #1a1e1e", paddingBottom: "6px" }}>
                    <div style={{ fontWeight: 600, color: "#e2e8f0" }}>{d.label} <code style={{ color: "#94a3b8", fontSize: "10px" }}>({d.path})</code></div>
                    <div style={{ display: "flex", gap: "10px", marginTop: "2px" }}>
                      <span style={{ color: "#ef4444", textDecoration: "line-through" }}>{d.oldVal}</span>
                      <span style={{ color: "#94a3b8" }}>→</span>
                      <span style={{ color: "#22c55e", fontWeight: 600 }}>{d.newVal}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowSaveConfirm(false)}
                disabled={saving}
              >
                {isEn ? "Cancel" : "Batal"}
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                className="admin-button primary"
                onClick={handleExecuteSave}
                disabled={saving}
              >
                {saving ? (isEn ? "Applying..." : "Menerapkan...") : (isEn ? "Apply & Save" : "Terapkan Perubahan")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Dialog Modal */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(2px)",
            display: "grid",
            placeContent: "center",
            padding: "16px"
          }}
        >
          <div style={{
            width: "min(500px, 92vw)",
            backgroundColor: "#0c0e0e",
            border: "1px solid #71313a",
            borderRadius: "6px",
            padding: "24px",
            boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5)"
          }}>
            <h3 id="reset-dialog-title" style={{ margin: "0 0 8px", fontSize: "18px", color: "#f87171", fontWeight: 600 }}>
              ⚠ {isEn ? "Reset Configuration to Default?" : "Kembalikan Konfigurasi ke Pengaturan Awal?"}
            </h3>
            <p style={{ margin: "0 0 20px", fontSize: "12px", color: "#d1d5db", lineHeight: 1.5 }}>
              {isEn
                ? "This will restore mftl.config.json back to the baseline factory defaults. Any custom security or branding rules will be lost."
                : "Tindakan ini akan mengembalikan seluruh berkas mftl.config.json ke pengaturan default awal. Seluruh kustomisasi tema, keamanan, dan domain akan dihapus."}
            </p>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowResetConfirm(false)}
                disabled={saving}
              >
                {isEn ? "Cancel" : "Batal"}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="admin-button danger"
                onClick={handleExecuteReset}
                disabled={saving}
              >
                {saving ? (isEn ? "Resetting..." : "Mereset...") : (isEn ? "Yes, Reset to Default" : "Ya, Reset ke Default")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
