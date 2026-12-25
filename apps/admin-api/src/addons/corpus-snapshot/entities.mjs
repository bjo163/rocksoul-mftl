import { defineEntity, p } from "@mikro-orm/sqlite";

export class CanonicalSnapshot {}

export const CanonicalSnapshotSchema = defineEntity({
  name: "CanonicalSnapshot",
  class: CanonicalSnapshot,
  tableName: "admin_canonical_snapshot",
  properties: {
    id: p.string().primary(),
    objectKey: p.string(),
    kind: p.string(),
    objectId: p.string(),
    sourcePath: p.string(),
    sha256: p.string(),
    rawJson: p.text(),
    importedAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
