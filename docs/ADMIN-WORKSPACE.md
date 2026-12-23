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

## Local operation

The root workspace commands are:

```powershell
npm run admin:db:migrate
npm run admin:import:dry-run
npm run admin:import:apply
npm run admin:dev
```

Run `admin:import:apply` only after reviewing the dry-run counts and schema errors. It inserts immutable snapshot rows and does not modify the JSON source files. The default database is `var/admin/mftl-admin.sqlite`, which is ignored by Git. Set `MFTL_ADMIN_DB_PATH` to the mounted persistent volume path on a server.

For the web build, set `VITE_ADMIN_API_BASE` to the Node API origin. Set `MFTL_ADMIN_CORS_ORIGINS` to the exact deployed MFTL web origin. The admin page is served at `/admin`; the SSO proxy should protect that route and the API origin.

The container recipe is `apps/admin-api/Dockerfile`. Mount `/var/lib/mftl` as persistent storage and supply all `MFTL_SSO_*` values as deployment secrets/configuration. `MFTL_ADMIN_HOST=0.0.0.0` in the image is for container networking; firewall or proxy rules must prevent direct untrusted access.
