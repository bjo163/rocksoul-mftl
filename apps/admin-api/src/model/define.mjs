export const FIELD_TYPES = new Set(["string", "text", "integer", "float", "boolean", "datetime", "json", "selection", "m2o"]);
export const ACCESS_BITS = Object.freeze(["create", "read", "write", "unlink"]);
export const MODEL_ROLES = Object.freeze(["editor", "reviewer", "admin"]);

function localErrors(definition) {
  const errors = [];
  if (!definition || typeof definition !== "object") return ["definition must be an object"];
  const { name, label, entity, fields, access, readOnly, optimisticLock, uniqueGroups, canUpdate, canUnlink } = definition;

  if (typeof name !== "string" || !/^[a-z][a-z0-9_]*$/.test(name)) errors.push("name must be snake_case");
  if (typeof label !== "string" || !label.trim()) errors.push("label is required");
  if (typeof entity !== "function") errors.push("entity must be an entity class");
  if (!fields || typeof fields !== "object" || !Object.keys(fields).length) errors.push("fields must be a non-empty object");
  if (!access || typeof access !== "object" || !Object.keys(access).length) errors.push("access must map at least one role");
  if (readOnly !== undefined && typeof readOnly !== "boolean") errors.push("readOnly must be a boolean");
  if (optimisticLock !== undefined && typeof optimisticLock !== "boolean") errors.push("optimisticLock must be a boolean");
  if (canUpdate !== undefined && typeof canUpdate !== "function") errors.push("canUpdate must be a function");
  if (canUnlink !== undefined && typeof canUnlink !== "function") errors.push("canUnlink must be a function");
  if (uniqueGroups !== undefined && (!Array.isArray(uniqueGroups) || uniqueGroups.some((group) => !Array.isArray(group) || group.length < 2))) {
    errors.push("uniqueGroups must be an array of field-name groups");
  }

  if (fields) {
    const id = fields.id;
    if (!id || id.type !== "string") errors.push("fields.id must be a string field");
    else if (!id.readonly) errors.push("fields.id must be readonly");

    for (const [key, field] of Object.entries(fields)) {
      if (!field || typeof field !== "object") {
        errors.push(`field ${key} must be an object`);
        continue;
      }
      if (!FIELD_TYPES.has(field.type)) errors.push(`field ${key} has unknown type "${field.type}"`);
      if (field.prop !== undefined && typeof field.prop !== "string") errors.push(`field ${key} prop must be a string`);
      if (field.normalize !== undefined && typeof field.normalize !== "function") errors.push(`field ${key} normalize must be a function`);
      if (field.pattern !== undefined && typeof field.pattern !== "string") errors.push(`field ${key} pattern must be a string`);
      if (field.required !== undefined && typeof field.required !== "boolean") errors.push(`field ${key} required must be a boolean`);
      if (field.readonly !== undefined && typeof field.readonly !== "boolean") errors.push(`field ${key} readonly must be a boolean`);
      if (field.unique !== undefined && typeof field.unique !== "boolean") errors.push(`field ${key} unique must be a boolean`);
      if (field.type === "selection" && (!Array.isArray(field.options) || !field.options.length || field.options.some((option) => typeof option !== "string"))) {
        errors.push(`field ${key} selection needs a non-empty string options array`);
      }
      if (field.type === "m2o" && (typeof field.ref !== "string" || !field.ref)) errors.push(`field ${key} m2o needs a ref model name`);
      if (["integer", "float"].includes(field.type) && field.min !== undefined && typeof field.min !== "number") errors.push(`field ${key} min must be a number`);
      if (["integer", "float"].includes(field.type) && field.max !== undefined && typeof field.max !== "number") errors.push(`field ${key} max must be a number`);
      if (["string", "text"].includes(field.type) && field.maxLength !== undefined && typeof field.maxLength !== "number") errors.push(`field ${key} maxLength must be a number`);
    }

    if (optimisticLock) {
      const version = fields.version;
      if (!version || version.type !== "integer") errors.push("optimisticLock requires an integer version field");
    }

    if (readOnly) {
      for (const [role, bits] of Object.entries(access)) {
        if (bits.some((bit) => bit !== "read")) errors.push(`read-only model grants more than read to ${role}`);
      }
    }
  }

  for (const [role, bits] of Object.entries(access ?? {})) {
    if (!MODEL_ROLES.includes(role)) errors.push(`unknown role "${role}"`);
    if (!Array.isArray(bits) || bits.some((bit) => !ACCESS_BITS.includes(bit))) errors.push(`access.${role} must only use ${ACCESS_BITS.join(", ")}`);
  }

  return errors;
}

export function defineModel(definition) {
  const errors = localErrors(definition);
  if (errors.length) throw new Error(`Invalid model "${definition?.name ?? "<unnamed>"}": ${errors.join("; ")}`);
  const odooMagicFields = {
    createUid: { prop: "createUid", type: "m2o", ref: "admin_user", required: false, readonly: true, unique: false },
    createDate: { prop: "createDate", type: "datetime", required: false, readonly: true, unique: false },
    writeUid: { prop: "writeUid", type: "m2o", ref: "admin_user", required: false, readonly: true, unique: false },
    writeDate: { prop: "writeDate", type: "datetime", required: false, readonly: true, unique: false },
  };
  const mergedFields = { ...definition.fields };
  for (const [magicKey, magicSpec] of Object.entries(odooMagicFields)) {
    if (!(magicKey in mergedFields)) mergedFields[magicKey] = magicSpec;
  }
  const fields = Object.fromEntries(
    Object.entries(mergedFields).map(([key, field]) => [key, { prop: key, required: false, readonly: false, unique: false, ...field }])
  );
  return Object.freeze({
    readOnly: false,
    optimisticLock: false,
    ...definition,
    fields: Object.freeze(fields),
    access: Object.freeze(Object.fromEntries(Object.entries(definition.access).map(([role, bits]) => [role, Object.freeze([...bits])]))),
  });
}
