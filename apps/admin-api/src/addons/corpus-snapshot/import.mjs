import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { CanonicalSnapshot } from "./entities.mjs";
import { DATASETS } from "./record-schemas.mjs";
import { SYSTEM_BOT_ID } from "../base/system-user.mjs";

function walkJson(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walkJson(fullPath) : entry.isFile() && entry.name.endsWith(".json") ? [fullPath] : [];
  });
}

function createValidators(repoRoot) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  return Object.fromEntries(
    Object.entries(DATASETS).map(([kind, dataset]) => {
      const schemaPath = path.join(repoRoot, "schemas", dataset.schema);
      if (!fs.existsSync(schemaPath)) throw new Error(`Missing schema for ${kind}: ${dataset.schema}`);
      const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
      return [kind, { dataset, validate: ajv.compile(schema) }];
    })
  );
}

function ajvErrorSummary(errors = []) {
  return errors.slice(0, 4).map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ");
}

export function scanBaseline({ repoRoot }) {
  const validators = createValidators(repoRoot);
  const objects = [];
  const errors = [];

  for (const [kind, { dataset, validate }] of Object.entries(validators)) {
    const directory = path.join(repoRoot, "data", dataset.directory);
    for (const filePath of walkJson(directory)) {
      const rawJson = fs.readFileSync(filePath, "utf8");
      let payload;
      try {
        payload = JSON.parse(rawJson);
      } catch (error) {
        errors.push({ path: path.relative(repoRoot, filePath), message: `Invalid JSON: ${error.message}` });
        continue;
      }

      if (!validate(payload)) {
        errors.push({
          path: path.relative(repoRoot, filePath),
          message: `Schema ${dataset.schema} failed: ${ajvErrorSummary(validate.errors)}`,
        });
        continue;
      }

      const objectId = payload[dataset.idField];
      if (typeof objectId !== "string" || objectId.length === 0) {
        errors.push({ path: path.relative(repoRoot, filePath), message: `Missing ${dataset.idField}.` });
        continue;
      }

      const sha256 = createHash("sha256").update(rawJson).digest("hex");
      objects.push({
        id: `${kind}:${objectId}:${sha256}`,
        objectKey: `${kind}:${objectId}`,
        kind,
        objectId,
        sourcePath: path.relative(repoRoot, filePath).split(path.sep).join("/"),
        sha256,
        rawJson,
      });
    }
  }

  return {
    objects,
    errors,
    counts: Object.fromEntries(Object.keys(DATASETS).map((kind) => [kind, objects.filter((item) => item.kind === kind).length])),
  };
}

export async function importBaseline(orm, scan, { now = new Date() } = {}) {
  if (scan.errors.length) throw new Error(`Baseline has ${scan.errors.length} validation error(s). Import aborted.`);
  return orm.em.transactional(async (em) => {
    let inserted = 0;
    let unchanged = 0;
    for (const item of scan.objects) {
      const existing = await em.findOne(CanonicalSnapshot, { id: item.id });
      if (existing) {
        unchanged += 1;
        continue;
      }
      em.persist(em.create(CanonicalSnapshot, {
        ...item,
        importedAt: now,
        createUid: SYSTEM_BOT_ID,
        createDate: now,
        writeUid: SYSTEM_BOT_ID,
        writeDate: now,
      }));
      inserted += 1;
    }
    await em.flush();
    return { scanned: scan.objects.length, inserted, unchanged, counts: scan.counts };
  });
}
