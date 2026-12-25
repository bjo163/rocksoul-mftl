import { AdminDraft } from "../draft-review/entities.mjs";
import { AdminServiceError } from "../base/errors.mjs";
import { audit } from "../base/audit.mjs";
import { resolveActorUid } from "../base/system-user.mjs";
import { latestSnapshot } from "../corpus-snapshot/queries.mjs";
import { relativeFile } from "../corpus-snapshot/record-schemas.mjs";

export function createExportService({ orm, now = () => new Date() }) {
  async function exportApproved(actor) {
    const em = orm.em.fork();
    const drafts = await em.find(AdminDraft, { status: "approved" }, { orderBy: { updatedAt: "asc" } });
    const files = [];
    const archiveProposals = [];

    for (const draft of drafts) {
      const snapshot = await latestSnapshot(em, draft.objectKey);
      if (draft.operation === "create" && snapshot) {
        throw new AdminServiceError(409, "export_conflict", `${draft.objectKey} appeared in canonical JSON after this draft was created.`);
      }
      if (draft.operation !== "create" && (!snapshot || snapshot.sha256 !== draft.baseHash)) {
        throw new AdminServiceError(409, "export_conflict", `${draft.objectKey} changed in canonical JSON after this draft was created.`, {
          currentHash: snapshot?.sha256 ?? null,
          baseHash: draft.baseHash,
        });
      }
      if (draft.operation === "archive") {
        archiveProposals.push({
          kind: draft.kind,
          objectId: draft.objectId,
          sourcePath: snapshot?.sourcePath ?? relativeFile(draft.kind, draft.objectId),
          note: draft.reviewNote,
          draftId: draft.id,
        });
      } else {
        files.push({
          kind: draft.kind,
          objectId: draft.objectId,
          path: snapshot?.sourcePath ?? relativeFile(draft.kind, draft.objectId),
          payload: JSON.parse(draft.payloadJson),
          baseHash: draft.baseHash,
          operation: draft.operation,
        });
      }
    }

    const timestamp = now();
    const actorUid = await resolveActorUid(em, actor);
    for (const draft of drafts) {
      draft.status = "exported";
      draft.version += 1;
      draft.updatedBy = actor.email;
      draft.updatedAt = timestamp;
      draft.writeUid = actorUid;
      draft.writeDate = timestamp;
    }

    const output = {
      format: "mftl-admin-json-export.v1",
      generatedAt: timestamp.toISOString(),
      generatedBy: actor.email,
      files,
      archiveProposals,
    };
    audit(em, actor.email, "export.generated", null, null, {
      draftIds: drafts.map((draft) => draft.id),
      fileCount: files.length,
      archiveProposalCount: archiveProposals.length,
    }, timestamp, actorUid);
    await em.flush();
    return output;
  }

  return { exportApproved };
}
