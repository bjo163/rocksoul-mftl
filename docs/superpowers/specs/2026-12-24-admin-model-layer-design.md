# Generic admin model layer design

## Intent

Add an ERP/Odoo-style model layer to the MFTL admin API so a new managed entity is declared once inside its addon and served by shared CRUD, search, metadata, validation, access-control, and audit code. Hand-written routes remain only for domain workflows (onboarding, draft review, export).

## Goals

- `defineModel()` declarations collected by the addon registry, with unique names and validated field/access metadata.
- Generic routes under `/api/admin/models`:
  - `GET /api/admin/models` — every model with field metadata, access bits, and record count.
  - `GET /api/admin/models/:model` — one model's metadata.
  - `GET /api/admin/models/:model/records` with `q`, `sort`, `limit`, `offset`, and exact-match field params — paginated list.
  - `GET /api/admin/models/:model/records/:id`, `POST /api/admin/models/:model/records`, `PUT/DELETE /api/admin/models/:model/records/:id`.
- Field types: `string`, `text`, `integer`, `float`, `boolean`, `datetime`, `json`, `selection`, `m2o`. Optional `prop` maps a field name onto a different entity property.
- Server-side validation: required, type, pattern, min/max/maxLength, selection options, unique (friendly pre-check), m2o target existence, unknown and readonly fields rejected.
- Access bits per role: `create`, `read`, `write`, `unlink`. Missing model access fails registry loading.
- Optimistic locking per model via `optimisticLock: true` and a `version` field; writes require `expectedVersion` and audit a field-level diff (`changes: { field: { from, to } }`).
- Optional `canUpdate` / `canUnlink` callbacks for policy guards (self-demotion, self-deletion).

## Models in this change

| Model | Addon | Access (editor / reviewer / admin) | Notes |
|---|---|---|---|
| `admin_audit_event` | base | - / read / read | read-only |
| `admin_user` | admin-user | read / read / create+read+write+unlink | cannot unlink self; cannot remove own admin role |
| `admin_canonical_snapshot` | corpus-snapshot | read / read / read | read-only |
| `admin_draft` | draft-review | read / read / read | generic layer is read-only; workflow routes own writes |
| `admin_setting` | settings | read / read / create+read+write+unlink | unique `key`, string `value` |
| `ui_translation` | ui-translation | read+write / read / create+read+write+unlink | unique (`key`,`locale`); export bundle route |
| `admin_task` | task | create+read+write / read / create+read+write+unlink | defaults `status=open`, `priority=p1`; `draftId` m2o; `version` lock |

Each new entity ships its own additive migration inside its addon. The root migration and the `admin_user` migration keep their applied names.

## Addon contract extension

`index.mjs` may export `models: [ModelDefinition, ...]`. The registry validates definitions after all addons load: known field types, selection options, access roles/bits, read-only models carrying no write bits, unique model names, and m2o targets that exist in the same registry.

## Server refactor

`createAdminServer({ env, orm })` builds registry, ORM, guards, and routes (addon routes plus model routes) and returns the HTTP server without listening; the CLI entrypoint listens when run directly. This lets the smoke test exercise real HTTP on an ephemeral port with an in-memory database.

## Translation export

`POST /api/admin/ui-translations/export` returns `mftl-ui-translations.v1` with sorted `{key, locale, value}` entries and writes an audit event. Applying translations to `apps/web/src/i18n/messages.ts` stays a reviewed code change; the admin API never rewrites source files.

## Non-goals

- No runtime translation loading on the public static site.
- No dynamic model creation from data; models are code-defined.
- No soft-delete in this iteration; drafts keep their cancel workflow.
- No frontend model browser yet; the backend metadata endpoint is the contract for it.

## Verification

- `admin:check` walks all modules.
- Smoke covers registry model validation, generic CRUD (create/list/search/sort/pagination/update diff/unlink), validation and ACL failures, unique and version conflicts, self-demotion and self-unlink guards, translation uniqueness and export, plus HTTP round-trips through `createAdminServer`.
- Real-database migrate applies three new migrations; baseline import stays idempotent.
- Full `npm run ci`.
