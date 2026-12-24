import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function readManifest(addonsDir, folder) {
  const file = path.join(addonsDir, folder, "addon.json");
  if (!fs.existsSync(file)) throw new Error(`Missing addon.json in addon folder "${folder}".`);
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`Invalid addon.json in "${folder}": ${error.message}`);
  }
  if (manifest.name !== folder) throw new Error(`addon.json name "${manifest.name}" must match folder "${folder}".`);
  if (typeof manifest.version !== "string" || !manifest.version) throw new Error(`Addon "${folder}" needs a version.`);
  if (!Array.isArray(manifest.depends)) throw new Error(`Addon "${folder}" needs a depends array.`);
  return manifest;
}

function topologicalSort(manifests) {
  const byName = new Map(manifests.map((manifest) => [manifest.name, manifest]));
  for (const manifest of manifests) {
    for (const dependency of manifest.depends) {
      if (!byName.has(dependency)) throw new Error(`Addon "${manifest.name}" depends on unknown addon "${dependency}".`);
      if (dependency === manifest.name) throw new Error(`Addon "${manifest.name}" cannot depend on itself.`);
    }
  }

  const indegree = new Map(manifests.map((manifest) => [manifest.name, manifest.depends.length]));
  const dependents = new Map(manifests.map((manifest) => [manifest.name, []]));
  for (const manifest of manifests) {
    for (const dependency of manifest.depends) dependents.get(dependency).push(manifest.name);
  }

  const sorted = [];
  const ready = manifests.filter((manifest) => manifest.depends.length === 0).map((manifest) => manifest.name).sort();
  while (ready.length) {
    const name = ready.shift();
    sorted.push(byName.get(name));
    for (const child of dependents.get(name)) {
      indegree.set(child, indegree.get(child) - 1);
      if (indegree.get(child) === 0) {
        ready.push(child);
        ready.sort();
      }
    }
  }

  if (sorted.length !== manifests.length) {
    const remaining = manifests.filter((manifest) => !sorted.includes(manifest)).map((manifest) => manifest.name);
    throw new Error(`Addon dependency cycle detected between: ${remaining.join(", ")}`);
  }
  return sorted;
}

export async function loadRegistry(addonsDir = path.join(import.meta.dirname, "addons")) {
  const folders = fs
    .readdirSync(addonsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (!folders.length) throw new Error(`No addons found in ${addonsDir}.`);

  const manifests = topologicalSort(folders.map((folder) => readManifest(addonsDir, folder)));
  const addons = [];
  for (const manifest of manifests) {
    const module = await import(pathToFileURL(path.join(addonsDir, manifest.name, "index.mjs")).href);
    if (typeof module.routes !== "function") throw new Error(`Addon "${manifest.name}" must export routes(ctx).`);
    addons.push({ manifest, module });
  }

  const models = addons.flatMap((addon) => addon.module.models ?? []);
  const modelNames = new Set();
  for (const model of models) {
    if (modelNames.has(model.name)) throw new Error(`Duplicate model name: ${model.name}`);
    modelNames.add(model.name);
    if (!model.fields?.id || model.fields.id.type !== "string") {
      throw new Error(`Model "${model.name}" must declare a readonly string id field.`);
    }
  }
  for (const model of models) {
    for (const [key, field] of Object.entries(model.fields)) {
      if (field.type === "m2o" && !modelNames.has(field.ref)) {
        throw new Error(`Model "${model.name}" field "${key}" references unknown model "${field.ref}".`);
      }
    }
  }

  return {
    addons,
    order: addons.map((addon) => addon.manifest.name),
    entities: addons.flatMap((addon) => addon.module.entities ?? []),
    migrations: addons.flatMap((addon) => addon.module.migrations ?? []),
    models,
    collectRoutes(ctx) {
      return addons.flatMap((addon) =>
        (addon.module.routes(ctx) ?? []).map((route) => ({ ...route, addon: addon.manifest.name }))
      );
    },
  };
}
