# Admin addon registry and onboarding UI design

## Intent

Restructure the MFTL admin API as Odoo-style addons with a full registry (manifest, dependency ordering, per-addon entities, migrations, and routes), and add a first-admin onboarding flow in the admin UI. Canonical JSON stays the source of truth; SQLite keeps drafts and admin state.

## Goals

- Every admin capability lives in one addon folder with an `addon.json` manifest declaring `name`, `version`, and `depends`.
- A registry loads addons, validates manifests, sorts dependencies topologically, and exposes their entities, migrations, and routes.
- The first admin is created from the admin UI: the deployer sets `MFTL_BOOTSTRAP_TOKEN`, an SSO-authenticated visitor enters the token on `/admin`, and the identity is persisted as an admin in SQLite.
- After setup, onboarding closes; admin role comes from the persisted row, editor/reviewer roles from SSO groups.
- No canonical `data/` file is written by the API.

## Non-goals

- No user-management UI for editing or revoking admins.
- No password accounts or sessions; identity always comes from the SSO proxy.
- No translation of corpus content.

## Current state

`apps/admin-api` has a flat layout: `entities.mjs`, `services/admin-service.mjs`, `services/baseline-import.mjs`, `record-schemas.mjs`, `auth.mjs`, `server.mjs` with hand-written routing, and one applied root migration. Roles come only from `MFTL_SSO_ROLE_MAP`, so there is no persisted first admin.

## Addon layout

```text
apps/admin-api/src/addons/
├── base/                 depends: []
│   addon.json, index.mjs, entities.mjs (AdminUser, AdminAuditEvent),
│   audit.mjs, errors.mjs, onboarding.mjs, routes.mjs,
│   migrations/Migration20261225000100.mjs (admin_user)
├── corpus-snapshot/      depends: [base]
│   addon.json, index.mjs, entities.mjs (CanonicalSnapshot),
│   record-schemas.mjs, import.mjs, routes.mjs
├── draft-review/         depends: [base, corpus-snapshot]
│   addon.json, index.mjs, entities.mjs (AdminDraft), service.mjs, routes.mjs
└── json-export/          depends: [draft-review, corpus-snapshot]
    addon.json, index.mjs, export.mjs, routes.mjs
```

`src/registry.mjs` reads the addons directory, validates manifests (folder name equals `name`, unique names, known `depends`, no cycles), topologically sorts them, imports each `index.mjs`, and returns ordered addons plus flattened `entities` and `migrations`.

`src/orm.mjs` accepts the registry and configures MikroORM with registry entities and `migrationsList = [Migration20261224000100, ...registry.migrations]`. The root migration keeps its history; new migrations belong to addons.

`src/server.mjs` keeps the HTTP shell (CORS, health, body parsing, error mapping) and mounts routes collected from addons with a small `:param` matcher. `src/cli.mjs` runs registry migrations and delegates import to the corpus-snapshot addon.

## Onboarding flow

1. `GET /api/admin/onboarding/status` requires a valid SSO identity only and returns `{ setupRequired: boolean }`.
2. When `setupRequired` is true, `/admin` renders the setup panel instead of the workspace.
3. `POST /api/admin/onboarding/complete` with `{ bootstrapToken }` requires an SSO identity, rejects when `MFTL_SSO_ROLE_MAP`-independent `MFTL_SSO_PROXY_TOKEN` is missing, compares the token in constant time, refuses when an admin already exists, inserts `admin_user`, and writes an `onboarding.completed` audit event.
4. Session responses always return the identity and its roles (possibly empty); route guards decide authorization. Data routes keep `editor`/`reviewer`/`admin` requirements. Onboarding routes need identity only, so the first admin does not depend on a group mapping.
5. Role resolution combines SSO group roles with a persistent `admin_user` match on email.

## Addon contract

```json
{ "name": "base", "version": "1.0.0", "depends": [], "description": "..." }
```

Each `index.mjs` exports `entities`, optional `migrations`, and `routes(ctx)`. `ctx` provides `orm`, `repoRoot`, `authenticate`, `requireRole`, `sendJson`, and shared helpers from `base` (`guarded`, `audit`, `AdminServiceError`).

## Data safety

- Migration for `admin_user` is additive; the existing migration keeps its applied name.
- Import remains append-only and schema-gated; export still refuses stale `baseHash` and never writes `data/`.
- `MFTL_BOOTSTRAP_TOKEN` is required for onboarding; without it the complete endpoint fails closed.

## Verification

- `admin:check` covers registry and addon sources.
- Smoke test: registry order and cycle rejection, onboarding status/complete/second-complete, role resolution, existing draft CRUD and export flow.
- Real-database migrate shows the new table; import stays idempotent.
- Full `npm run ci`.
- Browser check through `scripts/dev-sso-proxy.mjs`, a local-only header-injecting proxy, to exercise onboarding UI and workspace rendering.

## Rollout

Local: `admin:dev` for the API, `admin:dev-proxy` for the local proxy. Server: run the API behind the real SSO proxy on a persistent volume, set `MFTL_SSO_*` and `MFTL_BOOTSTRAP_TOKEN`, complete onboarding once from `/admin`.
