import { CanonicalSnapshot } from "./entities.mjs";

export async function latestSnapshot(em, objectKey) {
  return em.findOne(CanonicalSnapshot, { objectKey }, { orderBy: { importedAt: "desc", id: "desc" } });
}

export async function listObjects(orm, { kind, search = "" } = {}) {
  const em = orm.em.fork();
  const snapshots = await em.find(CanonicalSnapshot, kind ? { kind } : {}, { orderBy: { importedAt: "desc" } });
  const latestByKey = new Map();
  for (const snapshot of snapshots) if (!latestByKey.has(snapshot.objectKey)) latestByKey.set(snapshot.objectKey, snapshot);
  const needle = String(search).trim().toLowerCase();
  return [...latestByKey.values()]
    .filter((snapshot) => !needle || `${snapshot.objectId} ${snapshot.kind} ${snapshot.sourcePath}`.toLowerCase().includes(needle))
    .map((snapshot) => ({
      kind: snapshot.kind,
      objectId: snapshot.objectId,
      sourcePath: snapshot.sourcePath,
      sha256: snapshot.sha256,
      payload: JSON.parse(snapshot.rawJson),
    }));
}
