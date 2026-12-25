import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@rocksoul/ui/components/ui/button";
import { Input } from "@rocksoul/ui/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@rocksoul/ui/components/ui/native-select";
import { Textarea } from "@rocksoul/ui/components/ui/textarea";
import "./admin.css";
import { adminApi, AdminApiError, type AdminAuditEvent, type AdminDraft, type AdminObject, type AdminSession } from "./client";
import { ADMIN_TRANSLATIONS } from "./i18n";
import { ModelExplorer } from "./ModelExplorer";
import { SettingsConfigView } from "./SettingsConfigView";
import { useAuth } from "../auth/AuthContext";
import { LanguageSwitcher, useLocale } from "../i18n/locale";

type SelectedItem = { type: "object"; value: AdminObject } | { type: "draft"; value: AdminDraft } | null;
const KINDS = ["records", "candidates", "objects", "entities", "claims", "sources", "evidence", "drift", "benchmarks"];

function objectLabel(payload: Record<string, unknown>, fallback: string) {
  const label = payload.title ?? payload.name ?? payload.canonical_name;
  return typeof label === "string" && label.trim() ? label : fallback;
}

function translatedKind(kind: string, text: Record<keyof typeof ADMIN_TRANSLATIONS.id, string>) {
  const key = `kind${kind[0]?.toUpperCase() ?? ""}${kind.slice(1)}` as keyof typeof ADMIN_TRANSLATIONS.id;
  return typeof text[key] === "string" ? text[key] : kind;
}

function translatedStatus(status: string, text: Record<keyof typeof ADMIN_TRANSLATIONS.id, string>) {
  const key = `status${status === "in_review" ? "InReview" : status[0]?.toUpperCase() + status.slice(1)}` as keyof typeof ADMIN_TRANSLATIONS.id;
  return typeof text[key] === "string" ? text[key] : status;
}

function translatedOperation(operation: string, text: Record<keyof typeof ADMIN_TRANSLATIONS.id, string>) {
  const key = `operation${operation[0]?.toUpperCase() ?? ""}${operation.slice(1)}` as keyof typeof ADMIN_TRANSLATIONS.id;
  return typeof text[key] === "string" ? text[key] : operation;
}

function translatedError(error: unknown, text: Record<keyof typeof ADMIN_TRANSLATIONS.id, string>) {
  if (!(error instanceof AdminApiError)) return error instanceof Error ? error.message : text.connectionError;
  if (error.status === 401 || error.status === 403) return text.requestDenied;
  if (error.code === "base_hash_mismatch" || error.code === "export_conflict") return text.staleBaseline;
  if (error.code === "schema_validation_failed" || error.code === "object_id_mismatch") return text.invalidPayload;
  if (error.code === "version_conflict") return text.versionConflict;
  if (error.code === "review_note_required") return text.reviewNoteRequired;
  return error.message;
}

function downloadJson(value: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(value, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AdminApp() {
  const { locale } = useLocale();
  const { logout, setupRequired: authSetupRequired } = useAuth();
  const text = ADMIN_TRANSLATIONS[locale];
  const [session, setSession] = useState<AdminSession | null>(null);
  const [objects, setObjects] = useState<AdminObject[]>([]);
  const [drafts, setDrafts] = useState<AdminDraft[]>([]);
  const [audit, setAudit] = useState<AdminAuditEvent[]>([]);
  const [selected, setSelected] = useState<SelectedItem>(null);
  const [tab, setTab] = useState<"objects" | "drafts" | "models" | "audit" | "config">("objects");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);
  const [modelCount, setModelCount] = useState(0);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [operation, setOperation] = useState<"create" | "update" | "archive">("update");
  const [editing, setEditing] = useState(false);
  const [draftKind, setDraftKind] = useState("records");
  const [objectId, setObjectId] = useState("");
  const [payloadText, setPayloadText] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setupRequired, setSetupRequired] = useState(false);
  const [bootstrapToken, setBootstrapToken] = useState("");
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const identity = await adminApi.session();
      const setup = await adminApi.onboardingStatus();
      setSession(identity);
      setSetupRequired(setup.setupRequired);

      if (setup.setupRequired || identity.roles.length === 0) {
        setObjects([]);
        setDrafts([]);
        setAudit([]);
        setModelCount(0);
        setSelected(null);
        if (!setup.setupRequired && identity.roles.length === 0) setError(text.requestDenied);
        return;
      }

      const canReadAudit = identity.roles.some((role) => role === "reviewer" || role === "admin");
      const [canonical, draftRows, auditRows, modelRows] = await Promise.all([
        adminApi.objects({ kind: kind || undefined, search: search || undefined }),
        adminApi.drafts(),
        canReadAudit ? adminApi.audit() : Promise.resolve([]),
        adminApi.models(),
      ]);
      setObjects(canonical);
      setDrafts(draftRows);
      setAudit(auditRows);
      setModelCount(modelRows.length);
      setSelected((current) => {
        if (!current) return null;
        if (current.type === "draft") {
          const latest = draftRows.find((draft) => draft.id === current.value.id);
          return latest ? { type: "draft", value: latest } : null;
        }
        const latest = canonical.find((item) => item.kind === current.value.kind && item.objectId === current.value.objectId);
        return latest ? { type: "object", value: latest } : null;
      });
    } catch (caught) {
      const apiError = caught instanceof AdminApiError ? caught : null;
      setError(apiError?.status === 401 || apiError?.status === 403 ? text.accessDeniedHint : text.connectionError);
      setSession(null);
      setSetupRequired(false);
    } finally {
      setLoading(false);
    }
  }, [kind, search, text.accessDeniedHint, text.connectionError, text.requestDenied]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    try {
      await logout();
    } finally {
      window.history.pushState({}, "", "/login");
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  };

  const navigateToPath = (path: string) => {
    setUserMenuOpen(false);
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  const selectedDraft = selected?.type === "draft" ? selected.value : null;
  const isReviewer = Boolean(session?.roles.some((role) => role === "reviewer" || role === "admin"));
  const activeCount = useMemo(() => drafts.filter((draft) => !["cancelled", "exported"].includes(draft.status)).length, [drafts]);

  const beginNewDraft = () => {
    setSelected(null);
    setEditing(true);
    setOperation("create");
    setDraftKind(kind || "records");
    setObjectId("");
    setPayloadText("{\n  \"id\": \"\"\n}\n");
    setNotice("");
    setError("");
  };

  const selectObject = (item: AdminObject) => {
    setSelected({ type: "object", value: item });
    setEditing(false);
    setOperation("update");
    setDraftKind(item.kind);
    setObjectId(item.objectId);
    setPayloadText(JSON.stringify(item.payload, null, 2));
    setNotice("");
  };

  const selectDraft = (draft: AdminDraft) => {
    setSelected({ type: "draft", value: draft });
    setEditing(draft.status === "draft" || draft.status === "rejected");
    setOperation(draft.operation);
    setDraftKind(draft.kind);
    setObjectId(draft.objectId);
    setPayloadText(JSON.stringify(draft.payload, null, 2));
    setNotice("");
  };

  const saveDraft = async () => {
    if (!selectedDraft && !objectId.trim()) {
      setError(text.objectIdRequired);
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = JSON.parse(payloadText) as Record<string, unknown>;
      if (selectedDraft) {
        const saved = await adminApi.updateDraft(selectedDraft.id, selectedDraft.version, payload);
        setSelected({ type: "draft", value: saved });
        setNotice(text.draftSaved);
      } else {
        const baseHash = selected?.type === "object" ? selected.value.sha256 : null;
        const targetKind = selected?.type === "object" ? selected.value.kind : draftKind;
        const saved = await adminApi.createDraft({ kind: targetKind, objectId: objectId.trim(), operation, baseHash, payload });
        setSelected({ type: "draft", value: saved });
        setTab("drafts");
        setNotice(text.draftSaved);
      }
      setEditing(false);
      await refresh();
    } catch (caught) {
      if (caught instanceof SyntaxError) setError(text.malformedJson);
      else setError(translatedError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const submitForReview = async () => {
    if (!selectedDraft) return;
    setBusy(true);
    setError("");
    try {
      const updated = await adminApi.submitDraft(selectedDraft.id);
      setSelected({ type: "draft", value: updated });
      setNotice(text.submitted);
      await refresh();
    } catch (caught) {
      setError(translatedError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const review = async (decision: "approved" | "rejected") => {
    if (!selectedDraft) return;
    setBusy(true);
    setError("");
    try {
      const updated = await adminApi.reviewDraft(selectedDraft.id, decision, reviewNote);
      setSelected({ type: "draft", value: updated });
      setReviewNote("");
      setNotice(text.reviewed);
      await refresh();
    } catch (caught) {
      setError(translatedError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const cancelDraft = async () => {
    if (!selectedDraft) return;
    setBusy(true);
    setError("");
    try {
      const updated = await adminApi.cancelDraft(selectedDraft.id);
      setSelected({ type: "draft", value: updated });
      setEditing(false);
      setNotice(text.cancelledDraft);
      await refresh();
    } catch (caught) {
      setError(translatedError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const exportApproved = async () => {
    setBusy(true);
    setError("");
    try {
      const bundle = await adminApi.exportApproved();
      if (!bundle.files.length && !bundle.archiveProposals.length) {
        setNotice(text.exportEmpty);
      } else {
        downloadJson(bundle, text.exportFile);
        setNotice(text.exportReady);
      }
      await refresh();
    } catch (caught) {
      setError(translatedError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const submitSetup = async () => {
    if (!bootstrapToken.trim()) {
      setSetupError(text.setupTokenRequired);
      return;
    }
    setSetupBusy(true);
    setSetupError("");
    setNotice("");
    try {
      const updated = await adminApi.completeOnboarding(bootstrapToken);
      setSession(updated);
      setBootstrapToken("");
      setNotice(text.setupSuccess);
      await refresh();
    } catch (caught) {
      if (caught instanceof AdminApiError) {
        if (caught.code === "setup_not_configured") setSetupError(text.setupNotConfigured);
        else if (caught.code === "setup_already_done") setSetupError(text.setupAlreadyDone);
        else if (caught.code === "invalid_bootstrap_token") setSetupError(text.setupInvalidToken);
        else setSetupError(translatedError(caught, text));
      } else {
        setSetupError(caught instanceof Error ? caught.message : text.connectionError);
      }
    } finally {
      setSetupBusy(false);
    }
  };

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">MFTL / STORY OPERATIONS</p>
          <h1>{text.appName}</h1>
          <p className="admin-subtitle">{text.subtitle}</p>
        </div>
        <div className="admin-header-actions">
          <LanguageSwitcher />
          <Button type="button" variant="secondary" size="sm" className="admin-button secondary" onClick={() => void refresh()} disabled={busy || loading}>{text.refresh}</Button>
          {session ? (
            <div className="admin-user-menu-container" ref={userMenuRef}>
              <button
                type="button"
                className="admin-user-trigger"
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                onClick={() => setUserMenuOpen((prev) => !prev)}
              >
                <span className="admin-user-avatar" aria-hidden="true">
                  {(session.subject || session.email || "AD").slice(0, 2).toUpperCase()}
                </span>
                <div style={{ display: "grid", textAlign: "left", gap: "2px" }}>
                  <strong style={{ fontSize: "12px", lineHeight: 1.1 }}>{session.subject || session.email.split("@")[0]}</strong>
                  <small style={{ fontSize: "10px", color: "#929696", fontFamily: '"IBM Plex Mono", monospace' }}>
                    {session.roles[0]?.toUpperCase() || "USER"}
                  </small>
                </div>
                <span aria-hidden="true" style={{ fontSize: "10px", color: "#929696", marginLeft: "4px" }}>▾</span>
              </button>

              {userMenuOpen ? (
                <div className="admin-user-menu-dropdown" role="menu">
                  <div className="admin-user-menu-head">
                    <strong>{session.subject || session.email}</strong>
                    <small>{session.email}</small>
                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {session.roles.map((r) => (
                        <span key={r} className={`admin-user-role-badge role-${r}`}>
                          {r === "admin" ? "Admin" : r === "reviewer" ? "Reviewer" : "Editor"}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    className="admin-user-menu-item"
                    onClick={() => navigateToPath("/profile")}
                  >
                    <span>👤</span>
                    <span>{text.myProfile}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="admin-user-menu-item"
                    onClick={() => {
                      setTab("config");
                      setUserMenuOpen(false);
                    }}
                  >
                    <span>⚙️</span>
                    <span>{text.configTab}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="admin-user-menu-item"
                    onClick={() => navigateToPath("/")}
                  >
                    <span>🏛️</span>
                    <span>Observatory Publik</span>
                  </button>

                  <div className="admin-user-menu-divider" />

                  <button
                    type="button"
                    role="menuitem"
                    className="admin-user-menu-item logout"
                    onClick={() => void handleLogout()}
                  >
                    <span>🚪</span>
                    <span>{text.logout}</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {loading ? <div className="admin-notice" role="status">{text.loading}</div> : null}
      {!loading && !session ? (
        <section className="admin-access-panel" role="alert">
          <h2>{text.accessDenied}</h2>
          <p>
            {authSetupRequired
              ? (locale === "en"
                ? "No Superadmin exists yet. Complete first-run Superadmin onboarding to access the workspace."
                : "Belum ada akun Superadmin. Lakukan penyiapan Superadmin pertama untuk membuka ruang kerja.")
              : error}
          </p>
          <div className="admin-actions" style={{ marginTop: "12px" }}>
            {authSetupRequired ? (
              <Button
                type="button"
                variant="default"
                size="sm"
                className="admin-button primary"
                onClick={() => navigateToPath("/setup")}
              >
                {locale === "en" ? "Set up first Superadmin" : "Siapkan Superadmin Pertama"}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  className="admin-button primary"
                  onClick={() => navigateToPath("/login")}
                >
                  {locale === "en" ? "Sign in" : "Masuk ke Akun"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="admin-button secondary"
                  onClick={() => navigateToPath("/register")}
                >
                  {locale === "en" ? "Create Account" : "Daftar Akun"}
                </Button>
              </>
            )}
          </div>
        </section>
      ) : null}

      {!loading && session && setupRequired ? (
        <section className="admin-access-panel" aria-labelledby="admin-setup-title">
          <p className="admin-eyebrow">{text.firstRun}</p>
          <h2 id="admin-setup-title">{text.setupTitle}</h2>
          <p>{text.setupDescription}</p>
          <label className="admin-setup-field">
            <span>{text.bootstrapToken}</span>
            <Input
              type="password"
              value={bootstrapToken}
              onChange={(event) => setBootstrapToken(event.target.value)}
              autoComplete="off"
              placeholder={text.bootstrapToken}
              aria-label={text.bootstrapToken}
            />
          </label>
          <div className="admin-actions">
            <Button
              type="button"
              variant="default"
              size="sm"
              className="admin-button primary"
              disabled={setupBusy || !bootstrapToken.trim()}
              onClick={() => void submitSetup()}
            >
              {text.setupSubmit}
            </Button>
          </div>
          {setupError ? <p className="admin-message error" role="alert">{setupError}</p> : null}
          {notice ? <p className="admin-message success" role="status">{notice}</p> : null}
        </section>
      ) : null}

      {!loading && session && !setupRequired && session.roles.length === 0 ? (
        <section className="admin-access-panel" role="alert">
          <h2>{text.accessDenied}</h2>
          <p>{error || text.requestDenied}</p>
        </section>
      ) : null}

      {session && !setupRequired && session.roles.length > 0 ? (
        <>
          <div className="admin-stats" aria-label={text.columns}>
            <div><strong>{objects.length}</strong><span>{text.snapshots}</span></div>
            <div><strong>{activeCount}</strong><span>{text.drafts}</span></div>
            <div><strong>{modelCount}</strong><span>{text.modelsStat}</span></div>
            <div><strong>{audit.length}</strong><span>{text.audit}</span></div>
          </div>
          <div className="admin-toolbar">
            <div className="admin-tabs" role="tablist" aria-label={text.columns}>
              <Button type="button" variant="ghost" size="sm" role="tab" aria-selected={tab === "objects"} onClick={() => setTab("objects")}>{text.snapshots}</Button>
              <Button type="button" variant="ghost" size="sm" role="tab" aria-selected={tab === "drafts"} onClick={() => setTab("drafts")}>{text.drafts}</Button>
              <Button type="button" variant="ghost" size="sm" role="tab" aria-selected={tab === "models"} onClick={() => setTab("models")}>{text.modelsTab}</Button>
              {isReviewer ? <Button type="button" variant="ghost" size="sm" role="tab" aria-selected={tab === "audit"} onClick={() => setTab("audit")}>{text.audit}</Button> : null}
              <Button type="button" variant="ghost" size="sm" role="tab" aria-selected={tab === "config"} onClick={() => setTab("config")}>{text.configTab}</Button>
            </div>
            <Button type="button" variant="secondary" size="sm" className="admin-button secondary" onClick={() => void exportApproved()} disabled={busy || !isReviewer}>{text.export}</Button>
          </div>

          {tab === "models" ? (
            <ModelExplorer session={session} text={text} onMutated={refresh} />
          ) : tab === "config" ? (
            <SettingsConfigView session={session} onSaved={refresh} />
          ) : (
            <div className="admin-workbench">
            <section className="admin-list-panel" aria-label={text.columns}>
              {tab !== "audit" ? (
                <div className="admin-filters">
                  <label>
                    <span>{text.kind}</span>
                    <NativeSelect value={kind} onChange={(event) => setKind(event.target.value)}>
                      <NativeSelectOption value="">{text.allTypes}</NativeSelectOption>
                      {KINDS.map((item) => <NativeSelectOption key={item} value={item}>{translatedKind(item, text)}</NativeSelectOption>)}
                    </NativeSelect>
                  </label>
                  <label>
                    <span>{text.search}</span>
                    <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.search} />
                  </label>
                  <Button type="button" variant="default" size="sm" className="admin-button primary" onClick={beginNewDraft}>{text.create}</Button>
                </div>
              ) : null}
              {tab === "objects" ? (
                <div className="admin-list" role="list">
                  {objects.map((item) => (
                    <Button type="button" variant="ghost" role="listitem" className={`admin-row h-auto whitespace-normal text-left normal-case tracking-normal ${selected?.type === "object" && selected.value.objectId === item.objectId && selected.value.kind === item.kind ? "selected" : ""}`} key={`${item.kind}:${item.objectId}`} onClick={() => selectObject(item)}>
                      <span className="admin-row-kind">{translatedKind(item.kind, text)}</span>
                      <strong>{objectLabel(item.payload, item.objectId)}</strong>
                      <small>{item.objectId} · {item.sourcePath}</small>
                    </Button>
                  ))}
                  {!objects.length ? <p className="admin-empty">{text.empty}</p> : null}
                </div>
              ) : null}
              {tab === "drafts" ? (
                <div className="admin-list" role="list">
                  {drafts.map((draft) => (
                    <Button type="button" variant="ghost" role="listitem" className={`admin-row h-auto whitespace-normal text-left normal-case tracking-normal ${selectedDraft?.id === draft.id ? "selected" : ""}`} key={draft.id} onClick={() => selectDraft(draft)}>
                      <span className={`admin-status status-${draft.status}`}>{translatedStatus(draft.status, text)}</span>
                      <strong>{objectLabel(draft.payload, draft.objectId)}</strong>
                      <small>{translatedOperation(draft.operation, text)} · {translatedKind(draft.kind, text)} · v{draft.version} · {draft.updatedBy}</small>
                    </Button>
                  ))}
                  {!drafts.length ? <p className="admin-empty">{text.empty}</p> : null}
                </div>
              ) : null}
              {tab === "audit" ? (
                <div className="admin-list" role="list">
                  {audit.map((event) => (
                    <article className="admin-row audit-row" role="listitem" key={event.id}>
                      <span className="admin-row-kind">{event.action}</span>
                      <strong>{event.actor}</strong>
                      <small>{event.objectKey || event.draftId || "admin workspace"} · {new Date(event.occurredAt).toLocaleString(locale)}</small>
                    </article>
                  ))}
                  {!audit.length ? <p className="admin-empty">{text.empty}</p> : null}
                </div>
              ) : null}
            </section>

            <section className="admin-editor-panel" aria-label={text.payload}>
              {selected || (editing && operation === "create") ? (
                <>
                  <div className="admin-editor-head">
                    <div>
                      <p className="admin-eyebrow">
                        {selected
                          ? selected.type === "draft"
                            ? `${translatedStatus(selected.value.status, text)} / ${translatedOperation(selected.value.operation, text)}`
                            : text.readOnly
                          : `${text.create} / ${translatedOperation(operation, text)}`}
                      </p>
                      <h2>{selected ? objectLabel(selected.value.payload, selected.value.objectId) : text.create}</h2>
                      <small>{selected ? `${selected.value.kind}:${selected.value.objectId}` : `${draftKind}:${objectId || "..."}`}</small>
                    </div>
                    {selected?.type === "object" ? (
                      <div className="admin-actions">
                        <Button type="button" variant="default" size="sm" className="admin-button primary" onClick={() => { setOperation("update"); setEditing(true); setPayloadText(JSON.stringify(selected.value.payload, null, 2)); }}>{text.edit}</Button>
                        <Button type="button" variant="secondary" size="sm" className="admin-button secondary" onClick={() => { setOperation("archive"); setEditing(true); setPayloadText(JSON.stringify(selected.value.payload, null, 2)); }}>{text.archive}</Button>
                      </div>
                    ) : null}
                  </div>
                  {!selected && editing ? (
                    <div className="admin-filters" style={{ paddingInline: 0, borderBottom: 0 }}>
                      <label>
                        <span>{text.kind}</span>
                        <NativeSelect value={draftKind} onChange={(event) => setDraftKind(event.target.value)}>
                          {KINDS.map((item) => <NativeSelectOption key={item} value={item}>{translatedKind(item, text)}</NativeSelectOption>)}
                        </NativeSelect>
                      </label>
                      <label>
                        <span>{text.objectId}</span>
                        <Input value={objectId} onChange={(event) => setObjectId(event.target.value)} placeholder="MYTH-... / CLAIM-... / SOURCE-..." />
                      </label>
                    </div>
                  ) : null}
                  {selected?.type === "draft" && selected.value.baseHash ? <p className="admin-hash">{text.baseHash}: {selected.value.baseHash}</p> : null}
                  {selected?.type === "draft" && selected.value.reviewNote ? <p className="admin-review-note">{text.reviewNote}: {selected.value.reviewNote}</p> : null}
                  <label className="admin-payload-label">
                    <span>{text.payload}</span>
                    <Textarea value={payloadText} onChange={(event) => setPayloadText(event.target.value)} readOnly={!editing} spellCheck={false} />
                  </label>
                  <div className="admin-actions">
                    {editing ? <Button type="button" variant="default" size="sm" className="admin-button primary" disabled={busy} onClick={() => void saveDraft()}>{text.save}</Button> : null}
                    {selected?.type === "draft" && selected.value.status === "draft" ? <Button type="button" variant="default" size="sm" className="admin-button primary" disabled={busy} onClick={() => void submitForReview()}>{text.submit}</Button> : null}
                    {selected?.type === "draft" && selected.value.status === "in_review" && isReviewer ? <>
                      <Input className="admin-review-input" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder={text.reviewNote} aria-label={text.reviewNote} />
                      <Button type="button" variant="default" size="sm" className="admin-button primary" disabled={busy} onClick={() => void review("approved")}>{text.approve}</Button>
                      <Button type="button" variant="destructive" size="sm" className="admin-button danger" disabled={busy} onClick={() => void review("rejected")}>{text.reject}</Button>
                    </> : null}
                    {selected?.type === "draft" && ["draft", "rejected"].includes(selected.value.status) ? <Button type="button" variant="destructive" size="sm" className="admin-button danger" disabled={busy} onClick={() => void cancelDraft()}>{text.cancel}</Button> : null}
                  </div>
                </>
              ) : (
                <div className="admin-empty admin-editor-empty">{text.noSelection}</div>
              )}
              {error && session ? <p className="admin-message error" role="alert">{error}</p> : null}
              {notice ? <p className="admin-message success" role="status">{notice}</p> : null}
              {!error && session && selected?.type === "object" && !editing ? <p className="admin-message muted">{text.readOnly}</p> : null}
            </section>
          </div>
          )}
        </>
      ) : null}
    </main>
  );
}
