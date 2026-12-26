# Admin workspace

## Purpose

The admin workspace provides a team-facing place to stage MFTL data changes. The public Vercel site continues to serve the read-only static API. SQLite stores an immutable baseline snapshot, drafts, reviews, and audit events; it does not replace the canonical JSON files in Git.

```text
Git JSON baseline
       ↓ explicit import
SQLite snapshot + draft workspace
       ↓ editor CRUD
Draft → review → approval
       ↓ explicit JSON export bundle
Git review + schema validation
       ↓ normal index/API build
Public read-only MFTL site
```

## Data safety

- The importer reads all JSON objects from `data/records`, `data/candidates`, `data/objects`, `data/entities`, `data/claims`, `data/sources`, `data/evidence`, `data/drift`, and `data/benchmarks`.
- Each snapshot keeps the original JSON text, repository path, stable object ID, and SHA-256 hash. Snapshot rows are append-only. A changed source file creates a new snapshot instead of overwriting the previous one.
- Import fails closed if any JSON object does not pass its existing MFTL JSON Schema.
- `--dry-run` scans and reports without opening or writing the SQLite database.
- Admin create, update, and archive actions create drafts. Deleting a draft marks it cancelled; canonical JSON is never deleted by the API.
- Export contains only approved drafts. It checks each draft's `baseHash` against the latest imported JSON snapshot and refuses stale edits. Export returns paths and payloads as JSON and does not write into `data/`.
- Reviewers integrate the export through the existing repository review and CI workflow.

## Languages

The public explorer and admin interface support Indonesian (`id`, default) and English (`en`). UI messages live in `apps/web/src/i18n/messages.ts` and admin-specific labels live in `apps/web/src/admin/i18n.ts`. User choice is stored in browser local storage. Narrative records, source titles, quotations, taxonomy values, and other corpus content are not automatically translated or changed.

## Admin roles

The SSO proxy supplies an identity, email, group list, and a shared proxy token. `MFTL_SSO_ROLE_MAP` maps team groups to `editor`, `reviewer`, or `admin` roles:

- `editor`: browse canonical snapshots, create and edit drafts, submit drafts for review, cancel their editable drafts.
- `reviewer`: all editor permissions, approve or reject submitted drafts, and export approved changes.
- `admin`: all reviewer permissions.

MFTL does not manage passwords or team accounts. The API refuses to start without `MFTL_SSO_PROXY_TOKEN`; do not expose the API directly to the public network. The proxy must strip client-provided copies of the configured identity headers and inject its own authenticated values together with the shared token.

## First-run onboarding

When the database has no admin, `/admin` shows a setup panel instead of the workspace. The deployer sets `MFTL_BOOTSTRAP_TOKEN`; an SSO-authenticated visitor enters that token once, the identity is persisted in the `admin_user` table with role `admin`, an `onboarding.completed` audit event is written, and the flow closes. Later attempts return `setup_already_done`. Without `MFTL_BOOTSTRAP_TOKEN` the complete endpoint fails closed with `setup_not_configured`.

Role resolution combines the SSO group map with the persisted admin row, so the first admin does not depend on group configuration. Authentication validates only the proxy token and identity headers; each route enforces its own role requirement.

## Addon architecture

Admin capabilities are Odoo-style addons under `apps/admin-api/src/addons/`. Each addon folder contains an `addon.json` manifest (`name`, `version`, `depends`), its entities, optional migrations, and a `routes(ctx)` export:

```text
base               depends: []                        AdminUser, AdminAuditEvent, session, onboarding, audit
admin-user         depends: [base]                    admin_user generic model with self-protection guards
corpus-snapshot    depends: [base]                    CanonicalSnapshot, schema-gated import, GET /objects
draft-review       depends: [base, corpus-snapshot]   AdminDraft, CRUD and review routes
json-export        depends: [draft-review, corpus-snapshot]   approved bundle export
settings           depends: [base]                    admin_setting key-value workspace configuration
task               depends: [base, draft-review]      admin_task team operations linked to drafts
ui-translation     depends: [base]                    ui_translation terms and POST /ui-translations/export
```

`src/registry.mjs` validates manifests (folder equals `name`, known `depends`, no cycles), sorts addons topologically, and collects their entities, migrations, models, and routes. `src/app.mjs` composes the Fastify HTTP runtime (`http/cors.mjs`, `http/error-handler.mjs`, `http/route-adapter.mjs`) and mounts every addon and model endpoint under `/api/admin/*` and `/api/auth/*`. `src/model/` serves metadata, paginated list/search/sort, validation, ACL checks, optimistic locking, and field-diff audit logging under `/api/admin/models`, while `/admin` includes an **ERP Models** tab (`ModelExplorer`) generated from those definitions. `src/orm.mjs` configures MikroORM from the registry; the original root migration stays in the migrations list for history, and each addon owns its new migrations. To add a capability, create a new addon folder with a manifest, entities, models, and routes, then declare its dependencies.

## Local operation

The simplest way to run the full stack (index build + backend admin-api on `8787` with automatic migrations & baseline import + frontend web on `5173`) is a single command:

```powershell
npm run dev:all
```

Individual workspace commands remain available if you want granular control:

```powershell
npm run admin:status
npm run admin:db:migrate
npm run admin:import:dry-run
npm run admin:import:apply
npm run admin:dev
npm run admin:smoke
npm run admin:dev:proxy
```

`admin:dev` runs the API on `127.0.0.1:8787` (automatically running pending migrations and idempotently importing the canonical baseline unless `MFTL_ADMIN_AUTO_IMPORT=false`). `admin:status` prints SQLite row counts, Odoo metadata completeness, and persisted default users. `admin:dev:proxy` is optional and runs a loopback-only SSO header proxy on `127.0.0.1:8788` for testing reverse-proxy SSO setups; never run the development proxy outside a developer machine.

Run `admin:import:apply` only after reviewing the dry-run counts and schema errors. It inserts immutable snapshot rows and does not modify the JSON source files. The default database is `var/admin/mftl-admin.sqlite`, which is ignored by Git. Set `MFTL_ADMIN_DB_PATH` to the mounted persistent volume path on a server.

For the web build, set `VITE_ADMIN_API_BASE` to the Node API origin. Set `MFTL_ADMIN_CORS_ORIGINS` to the exact deployed MFTL web origin. The admin page is served at `/admin`; the SSO proxy should protect that route and the API origin.

The container recipe is `apps/admin-api/Dockerfile`. Mount `/var/lib/mftl` as persistent storage and supply all `MFTL_SSO_*` values as deployment secrets/configuration. `MFTL_ADMIN_HOST=0.0.0.0` in the image is for container networking; firewall or proxy rules must prevent direct untrusted access.
