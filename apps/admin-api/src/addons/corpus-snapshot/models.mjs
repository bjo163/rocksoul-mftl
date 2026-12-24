import { defineModel } from "../../model/define.mjs";
import { CanonicalSnapshot } from "./entities.mjs";

export const CanonicalSnapshotModel = defineModel({
  name: "admin_canonical_snapshot",
  label: "Canonical JSON snapshot",
  description: "Append-only imported baseline of a canonical MFTL JSON object.",
  entity: CanonicalSnapshot,
  readOnly: true,
  fields: {
    id: { type: "string", readonly: true },
    objectKey: { type: "string", required: true },
    kind: { type: "selection", required: true, options: ["records", "candidates", "objects", "entities", "claims", "sources", "evidence", "drift", "benchmarks"] },
    objectId: { type: "string", required: true },
    sourcePath: { type: "string", required: true },
    sha256: { type: "string", required: true },
    rawJson: { type: "json" },
    importedAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["read"],
    reviewer: ["read"],
    admin: ["read"],
  },
});
