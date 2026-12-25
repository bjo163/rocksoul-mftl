import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@rocksoul/ui/components/ui/button";
import { Input } from "@rocksoul/ui/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@rocksoul/ui/components/ui/native-select";
import { Textarea } from "@rocksoul/ui/components/ui/textarea";
import {
  adminApi,
  AdminApiError,
  type AdminAccessBit,
  type AdminFieldMeta,
  type AdminModelMeta,
  type AdminSession,
} from "./client";
import { ADMIN_TRANSLATIONS } from "./i18n";

export interface ModelExplorerProps {
  session: AdminSession;
  text: Record<keyof typeof ADMIN_TRANSLATIONS.id, string>;
  onMutated?: () => Promise<void> | void;
}

const PAGE_SIZE = 20;

function hasBit(model: AdminModelMeta | null, session: AdminSession, bit: AdminAccessBit): boolean {
  if (!model) return false;
  if (model.readOnly && bit !== "read") return false;
  return session.roles.some((role) => model.access[role]?.includes(bit));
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

function formatCell(value: unknown, field: AdminFieldMeta): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "json") {
    const raw = typeof value === "string" ? value : JSON.stringify(value);
    return raw.length > 64 ? `${raw.slice(0, 61)}…` : raw;
  }
  if (field.type === "datetime") {
    const text = String(value);
    return text.length >= 19 ? text.slice(0, 19).replace("T", " ") : text;
  }
  const text = String(value);
  return text.length > 64 ? `${text.slice(0, 61)}…` : text;
}

function toFormValues(model: AdminModelMeta, record: Record<string, unknown> | null): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, field] of Object.entries(model.fields)) {
    const raw = record ? record[key] : field.default;
    if (raw === undefined || raw === null) {
      values[key] = "";
    } else if (field.type === "json") {
      values[key] = typeof raw === "string" ? raw : JSON.stringify(raw, null, 2);
    } else if (field.type === "boolean") {
      values[key] = raw === true ? "true" : raw === false ? "false" : "";
    } else {
      values[key] = String(raw);
    }
  }
  return values;
}

function pickSummaryColumns(model: AdminModelMeta): string[] {
  const preferred = [
    "title",
    "key",
    "email",
    "objectKey",
    "status",
    "priority",
    "role",
    "isBot",
    "locale",
    "value",
    "action",
    "actor",
    "kind",
    "assignee",
    "writeUid",
    "writeDate",
    "updatedAt",
    "occurredAt",
    "createdAt",
  ];
  const cols = preferred.filter((key) => key in model.fields);
  if (cols.length < 3) {
    for (const key of Object.keys(model.fields)) {
      if (!cols.includes(key) && model.fields[key].type !== "json") cols.push(key);
    }
  }
  if (!cols.length && "id" in model.fields) cols.push("id");
  return cols.slice(0, 4);
}

function formatModelError(
  error: unknown,
  text: Record<keyof typeof ADMIN_TRANSLATIONS.id, string>
): string {
  if (!(error instanceof AdminApiError)) {
    return error instanceof Error ? error.message : text.connectionError;
  }
  if (error.status === 401 || error.status === 403) return text.requestDenied;
  if (error.code === "unique_violation") return text.modelUniqueViolation;
  if (error.code === "version_conflict") return text.versionConflict;
  if (error.code === "m2o_not_found") return text.modelM2oNotFound;
  if (error.code === "validation_failed" && Array.isArray(error.details)) {
    const detailText = error.details
      .map((item) => {
        const entry = item as { field?: string; message?: string };
        return entry.field ? `${entry.field} ${entry.message ?? ""}`.trim() : "";
      })
      .filter(Boolean)
      .join("; ");
    return detailText ? `${text.modelValidationFailed} ${detailText}` : text.modelValidationFailed;
  }
  return error.message;
}

export function ModelExplorer({ session, text, onMutated }: ModelExplorerProps) {
  const [models, setModels] = useState<AdminModelMeta[]>([]);
  const [activeName, setActiveName] = useState<string>("");
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [m2oOptions, setM2oOptions] = useState<Record<string, Array<{ id: string; label: string }>>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loadingModels, setLoadingModels] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const activeModel = useMemo(
    () => models.find((model) => model.name === activeName) ?? models[0] ?? null,
    [models, activeName]
  );

  const selectedRecord = useMemo(() => {
    if (!selectedId) return null;
    return records.find((row) => String(row.id) === selectedId) ?? null;
  }, [records, selectedId]);

  const loadModels = useCallback(async () => {
    setLoadingModels(true);
    setError("");
    try {
      const list = await adminApi.models();
      const ordered = [...list].sort((a, b) => Number(a.readOnly) - Number(b.readOnly) || a.name.localeCompare(b.name));
      setModels(ordered);
      setActiveName((current) => (current && ordered.some((m) => m.name === current) ? current : ordered[0]?.name ?? ""));
    } catch (caught) {
      setError(formatModelError(caught, text));
    } finally {
      setLoadingModels(false);
    }
  }, [text]);

  useEffect(() => {
    void loadModels();
  }, [loadModels]);

  const loadRecords = useCallback(async () => {
    if (!activeModel) return;
    setLoadingRows(true);
    setError("");
    try {
      const page = await adminApi.modelRecords(activeModel.name, {
        q: q || undefined,
        sort: sort || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setRecords(page.data);
      setTotal(page.total);
    } catch (caught) {
      setError(formatModelError(caught, text));
      setRecords([]);
      setTotal(0);
    } finally {
      setLoadingRows(false);
    }
  }, [activeModel, offset, q, sort, text]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (!activeModel) return;
    const refs = [
      ...new Set(
        Object.values(activeModel.fields)
          .filter((field) => field.type === "m2o" && field.ref)
          .map((field) => field.ref as string)
      ),
    ];
    if (!refs.length) {
      setM2oOptions({});
      return;
    }
    let cancelled = false;
    Promise.all(
      refs.map(async (refName) => {
        try {
          const page = await adminApi.modelRecords(refName, { limit: 100, offset: 0 });
          return [
            refName,
            page.data.map((row) => ({
              id: String(row.id ?? ""),
              label:
                refName === "admin_user"
                  ? `${String(row.subject ?? row.email ?? row.id)} (${String(row.email ?? "")})${row.isBot ? " [BOT]" : ""}`
                  : String(row.title ?? row.objectKey ?? row.email ?? row.key ?? row.id ?? ""),
            })),
          ] as const;
        } catch {
          return [refName, []] as const;
        }
      })
    ).then((entries) => {
      if (!cancelled) setM2oOptions(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [activeModel]);

  const switchModel = (name: string) => {
    setActiveName(name);
    setOffset(0);
    setQ("");
    setSort("");
    setSelectedId(null);
    setIsCreating(false);
    setConfirmDelete(false);
    setError("");
    setNotice("");
  };

  const selectRow = (row: Record<string, unknown>) => {
    if (!activeModel) return;
    setSelectedId(String(row.id ?? ""));
    setIsCreating(false);
    setConfirmDelete(false);
    setFormValues(toFormValues(activeModel, row));
    setError("");
    setNotice("");
  };

  const startCreate = () => {
    if (!activeModel) return;
    setSelectedId(null);
    setIsCreating(true);
    setConfirmDelete(false);
    setFormValues(toFormValues(activeModel, null));
    setError("");
    setNotice("");
  };

  const canCreate = hasBit(activeModel, session, "create");
  const canWrite = hasBit(activeModel, session, "write");
  const canUnlink = hasBit(activeModel, session, "unlink");
  const isEditable = activeModel ? (isCreating ? canCreate : Boolean(selectedRecord) && canWrite) : false;

  const buildPayload = (model: AdminModelMeta): Record<string, unknown> => {
    const payload: Record<string, unknown> = {};
    for (const [key, field] of Object.entries(model.fields)) {
      if (field.readonly) continue;
      if (model.optimisticLock && key === "version") continue;
      const raw = formValues[key] ?? "";
      if (raw === "") {
        if (!isCreating && !field.required) payload[key] = null;
        continue;
      }
      if (field.type === "integer" || field.type === "float") {
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || (field.type === "integer" && !Number.isInteger(parsed))) {
          throw new Error(`${text.modelInvalidNumberField} "${key}".`);
        }
        payload[key] = parsed;
      } else if (field.type === "boolean") {
        payload[key] = raw === "true";
      } else if (field.type === "json") {
        try {
          payload[key] = JSON.parse(raw);
        } catch {
          throw new Error(`${text.modelInvalidJsonField} "${key}".`);
        }
      } else {
        payload[key] = raw;
      }
    }
    if (!isCreating && model.optimisticLock && selectedRecord) {
      payload.expectedVersion = selectedRecord.version;
    }
    return payload;
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeModel || !isEditable) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = buildPayload(activeModel);
      if (isCreating) {
        const created = await adminApi.createModelRecord(activeModel.name, payload);
        setIsCreating(false);
        setSelectedId(String(created.id ?? ""));
        setFormValues(toFormValues(activeModel, created));
      } else if (selectedRecord) {
        const updated = await adminApi.updateModelRecord(activeModel.name, String(selectedRecord.id), payload);
        setFormValues(toFormValues(activeModel, updated));
      }
      setNotice(text.modelSaved);
      await loadRecords();
      await onMutated?.();
    } catch (caught) {
      setError(formatModelError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!activeModel || !selectedRecord || !canUnlink) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminApi.deleteModelRecord(activeModel.name, String(selectedRecord.id));
      setSelectedId(null);
      setConfirmDelete(false);
      setNotice(text.modelDeleted);
      await loadRecords();
      await onMutated?.();
    } catch (caught) {
      setError(formatModelError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const handleExportTranslations = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const bundle = await adminApi.exportTranslations();
      downloadJson(bundle, text.modelTranslationsFile);
      setNotice(text.modelTranslationsExported);
      await onMutated?.();
    } catch (caught) {
      setError(formatModelError(caught, text));
    } finally {
      setBusy(false);
    }
  };

  const columns = activeModel ? pickSummaryColumns(activeModel) : [];
  const sortableFields = activeModel
    ? Object.entries(activeModel.fields)
        .filter(([, field]) => field.type !== "json")
        .map(([key]) => key)
    : [];

  return (
    <div className="erp-shell">
      <div className="erp-model-bar" role="tablist" aria-label={text.modelSelector}>
        {models.map((model) => (
          <Button
            key={model.name}
            type="button"
            variant="ghost"
            size="sm"
            role="tab"
            aria-selected={activeModel?.name === model.name}
            className={`erp-model-pill ${activeModel?.name === model.name ? "is-active" : ""}`}
            onClick={() => switchModel(model.name)}
          >
            <span>{model.label}</span>
            {model.readOnly ? <em>{text.modelReadOnlyBadge}</em> : null}
          </Button>
        ))}
      </div>

      {loadingModels ? <div className="admin-notice" role="status">{text.loading}</div> : null}

      {activeModel ? (
        <div className="admin-workbench">
          <section className="admin-list-panel" aria-label={activeModel.label}>
            <div className="erp-list-head">
              <div>
                <p className="admin-eyebrow">{activeModel.name}</p>
                {activeModel.description ? <small className="erp-model-desc">{activeModel.description}</small> : null}
              </div>
              <div className="admin-actions" style={{ marginTop: 0 }}>
                {activeModel.name === "ui_translation" ? (
                  <Button type="button" variant="secondary" size="sm" className="admin-button secondary" disabled={busy} onClick={() => void handleExportTranslations()}>
                    {text.modelExportTranslations}
                  </Button>
                ) : null}
                {canCreate ? (
                  <Button type="button" variant="default" size="sm" className="admin-button primary" onClick={startCreate}>
                    {text.modelNewRecord}
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="erp-filters">
              <Input
                type="search"
                value={q}
                onChange={(event) => {
                  setQ(event.target.value);
                  setOffset(0);
                }}
                placeholder={text.modelSearchPlaceholder}
                aria-label={text.modelSearchPlaceholder}
              />
              <NativeSelect
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setOffset(0);
                }}
                aria-label={text.modelSort}
              >
                <NativeSelectOption value="">{text.modelSort}: Default</NativeSelectOption>
                {sortableFields.map((fieldKey) => (
                  <React.Fragment key={fieldKey}>
                    <NativeSelectOption value={`${fieldKey}:asc`}>{fieldKey} ↑</NativeSelectOption>
                    <NativeSelectOption value={`${fieldKey}:desc`}>{fieldKey} ↓</NativeSelectOption>
                  </React.Fragment>
                ))}
              </NativeSelect>
            </div>

            <div className="erp-table-wrap">
              {loadingRows ? (
                <p className="admin-empty">{text.loading}</p>
              ) : records.length ? (
                <table className="erp-table">
                  <thead>
                    <tr>
                      {columns.map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((row) => {
                      const rowId = String(row.id ?? "");
                      const isSelected = !isCreating && selectedId === rowId;
                      return (
                        <tr
                          key={rowId}
                          className={isSelected ? "selected" : ""}
                          onClick={() => selectRow(row)}
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              selectRow(row);
                            }
                          }}
                        >
                          {columns.map((col) => (
                            <td key={col}>{formatCell(row[col], activeModel.fields[col])}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <p className="admin-empty">{text.modelEmpty}</p>
              )}
            </div>

            <div className="erp-pagination">
              <span>
                {text.modelTotal}: {total}
              </span>
              <div className="admin-actions" style={{ marginTop: 0 }}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="admin-button secondary"
                  disabled={offset === 0 || loadingRows}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                  {text.modelPrev}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="admin-button secondary"
                  disabled={offset + PAGE_SIZE >= total || loadingRows}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                  {text.modelNext}
                </Button>
              </div>
            </div>
          </section>

          <section className="admin-editor-panel" aria-label={activeModel.label}>
            {isCreating || selectedRecord ? (
              <form className="erp-form" onSubmit={(event) => void handleSave(event)}>
                <div className="admin-editor-head">
                  <div>
                    <p className="admin-eyebrow">
                      {isCreating ? text.modelNewRecord : `${activeModel.name} · ${selectedId}`}
                    </p>
                    <h2>
                      {isCreating
                        ? activeModel.label
                        : String(selectedRecord?.title ?? selectedRecord?.key ?? selectedRecord?.email ?? selectedRecord?.objectKey ?? selectedRecord?.id ?? activeModel.label)}
                    </h2>
                    {!isCreating && activeModel.optimisticLock && selectedRecord ? (
                      <small>
                        {text.modelVersion}: {String(selectedRecord.version ?? 1)}
                      </small>
                    ) : null}
                  </div>
                  {!isCreating && selectedRecord && canUnlink ? (
                    <div className="admin-actions" style={{ marginTop: 0 }}>
                      {confirmDelete ? (
                        <>
                          <Button type="button" variant="destructive" size="sm" className="admin-button danger" disabled={busy} onClick={() => void handleDelete()}>
                            {text.modelConfirmDelete}
                          </Button>
                          <Button type="button" variant="secondary" size="sm" className="admin-button secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>
                            {text.modelCancelDelete}
                          </Button>
                        </>
                      ) : (
                        <Button type="button" variant="destructive" size="sm" className="admin-button danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
                          {text.modelDelete}
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>

                {activeModel.readOnly ? <p className="admin-message muted">{text.modelReadOnlyNote}</p> : null}

                <div className="erp-fields">
                  {Object.entries(activeModel.fields)
                    .filter(([key]) => !["createUid", "createDate", "writeUid", "writeDate"].includes(key))
                    .map(([key, field]) => {
                    const isReadOnlyField = field.readonly || (activeModel.optimisticLock && key === "version") || !isEditable;
                    if (isCreating && (field.readonly || (activeModel.optimisticLock && key === "version"))) {
                      return null;
                    }
                    const value = formValues[key] ?? "";
                    const setValue = (next: string) => setFormValues((prev) => ({ ...prev, [key]: next }));

                    return (
                      <label className="erp-field" key={key}>
                        <span>
                          {key}
                          {field.required && !field.readonly ? <em> * {text.modelRequiredMark}</em> : null}
                        </span>
                        {field.type === "selection" ? (
                          <NativeSelect value={value} disabled={isReadOnlyField} onChange={(event) => setValue(event.target.value)}>
                            {!field.required ? <NativeSelectOption value="">{text.modelNoneOption}</NativeSelectOption> : null}
                            {(field.options ?? []).map((opt) => (
                              <NativeSelectOption key={opt} value={opt}>
                                {opt}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        ) : field.type === "boolean" ? (
                          <NativeSelect value={value} disabled={isReadOnlyField} onChange={(event) => setValue(event.target.value)}>
                            {!field.required ? <NativeSelectOption value="">{text.modelNoneOption}</NativeSelectOption> : null}
                            <NativeSelectOption value="true">{text.modelBooleanTrue}</NativeSelectOption>
                            <NativeSelectOption value="false">{text.modelBooleanFalse}</NativeSelectOption>
                          </NativeSelect>
                        ) : field.type === "m2o" ? (
                          <NativeSelect value={value} disabled={isReadOnlyField} onChange={(event) => setValue(event.target.value)}>
                            <NativeSelectOption value="">{text.modelNoneOption}</NativeSelectOption>
                            {(m2oOptions[field.ref ?? ""] ?? []).map((opt) => (
                              <NativeSelectOption key={opt.id} value={opt.id}>
                                {opt.label}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        ) : field.type === "text" || field.type === "json" ? (
                          <Textarea
                            value={value}
                            readOnly={isReadOnlyField}
                            rows={field.type === "json" ? 5 : 3}
                            spellCheck={false}
                            onChange={(event) => setValue(event.target.value)}
                          />
                        ) : field.type === "datetime" ? (
                          <div className="erp-datetime-row">
                            <Input
                              type="text"
                              value={value}
                              readOnly={isReadOnlyField}
                              placeholder="2026-12-30T10:00:00.000Z"
                              onChange={(event) => setValue(event.target.value)}
                            />
                            {!isReadOnlyField ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="admin-button secondary"
                                onClick={() => setValue(new Date().toISOString())}
                              >
                                {text.modelSetNow}
                              </Button>
                            ) : null}
                          </div>
                        ) : (
                          <Input
                            type={field.type === "integer" || field.type === "float" ? "number" : "text"}
                            step={field.type === "integer" ? "1" : field.type === "float" ? "any" : undefined}
                            value={value}
                            readOnly={isReadOnlyField}
                            onChange={(event) => setValue(event.target.value)}
                          />
                        )}
                      </label>
                    );
                  })}
                </div>

                {!isCreating && selectedRecord ? (
                  <div
                    className="erp-odoo-metadata"
                    aria-label="Metadata Audit Odoo"
                    style={{
                      marginTop: "14px",
                      padding: "12px 14px",
                      borderRadius: "4px",
                      border: "1px solid #252929",
                      background: "#0a0c0c",
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "10px",
                      fontSize: "11px",
                      fontFamily: '"IBM Plex Mono", monospace',
                    }}
                  >
                    <div>
                      <span style={{ display: "block", color: "#808585", fontSize: "10px" }}>create_uid</span>
                      <strong style={{ color: "#e6e8e8" }}>
                        {m2oOptions["admin_user"]?.find((u) => u.id === String(selectedRecord.createUid ?? ""))?.label ??
                          String(selectedRecord.createUid ?? "—")}
                      </strong>
                    </div>
                    <div>
                      <span style={{ display: "block", color: "#808585", fontSize: "10px" }}>create_date</span>
                      <strong style={{ color: "#e6e8e8" }}>
                        {formatCell(selectedRecord.createDate, { type: "datetime", prop: "createDate", required: false, readonly: true, unique: false })}
                      </strong>
                    </div>
                    <div>
                      <span style={{ display: "block", color: "#808585", fontSize: "10px" }}>write_uid</span>
                      <strong style={{ color: "#e6e8e8" }}>
                        {m2oOptions["admin_user"]?.find((u) => u.id === String(selectedRecord.writeUid ?? ""))?.label ??
                          String(selectedRecord.writeUid ?? "—")}
                      </strong>
                    </div>
                    <div>
                      <span style={{ display: "block", color: "#808585", fontSize: "10px" }}>write_date</span>
                      <strong style={{ color: "#e6e8e8" }}>
                        {formatCell(selectedRecord.writeDate, { type: "datetime", prop: "writeDate", required: false, readonly: true, unique: false })}
                      </strong>
                    </div>
                  </div>
                ) : null}

                {isEditable ? (
                  <div className="admin-actions">
                    <Button type="submit" variant="default" size="sm" className="admin-button primary" disabled={busy}>
                      {text.modelSave}
                    </Button>
                  </div>
                ) : null}
              </form>
            ) : (
              <div className="admin-empty admin-editor-empty">{text.modelSelectPrompt}</div>
            )}

            {error ? (
              <p className="admin-message error" role="alert">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className="admin-message success" role="status">
                {notice}
              </p>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}
