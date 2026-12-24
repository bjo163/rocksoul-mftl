import { FIELD_TYPES } from "./define.mjs";

function fail(message) {
  return { ok: false, value: undefined, message };
}

function pass(value) {
  return { ok: true, value, message: null };
}

export function coerceFieldValue(field, raw) {
  if (raw === undefined || raw === null) {
    if (field.required) return fail("is required");
    return pass(null);
  }

  switch (field.type) {
    case "string":
    case "text": {
      if (typeof raw !== "string") return fail("must be a string");
      if (field.maxLength !== undefined && raw.length > field.maxLength) return fail(`must be at most ${field.maxLength} characters`);
      if (field.pattern !== undefined && !new RegExp(field.pattern).test(raw)) return fail(`does not match ${field.pattern}`);
      return pass(raw);
    }
    case "integer": {
      if (typeof raw !== "number" || !Number.isInteger(raw)) return fail("must be an integer");
      if (field.min !== undefined && raw < field.min) return fail(`must be >= ${field.min}`);
      if (field.max !== undefined && raw > field.max) return fail(`must be <= ${field.max}`);
      return pass(raw);
    }
    case "float": {
      if (typeof raw !== "number" || !Number.isFinite(raw)) return fail("must be a finite number");
      if (field.min !== undefined && raw < field.min) return fail(`must be >= ${field.min}`);
      if (field.max !== undefined && raw > field.max) return fail(`must be <= ${field.max}`);
      return pass(raw);
    }
    case "boolean": {
      if (typeof raw !== "boolean") return fail("must be a boolean");
      return pass(raw);
    }
    case "datetime": {
      if (raw instanceof Date) {
        if (Number.isNaN(raw.getTime())) return fail("must be a valid datetime");
        return pass(raw);
      }
      if (typeof raw !== "string") return fail("must be an ISO-8601 datetime string");
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) return fail("must be a valid datetime");
      return pass(date);
    }
    case "json": {
      if (typeof raw !== "object") return fail("must be a JSON object or array");
      try {
        JSON.stringify(raw);
      } catch {
        return fail("must be JSON-serializable");
      }
      return pass(raw);
    }
    case "selection": {
      if (typeof raw !== "string" || !field.options.includes(raw)) return fail(`must be one of: ${field.options.join(", ")}`);
      return pass(raw);
    }
    case "m2o": {
      if (typeof raw !== "string" || !raw.trim()) return fail("must be a record id string");
      return pass(raw);
    }
    default:
      return fail(`has unsupported type "${field.type}"`);
  }
}

export function coerceQueryValue(field, raw) {
  if (field.type === "json") return fail("cannot be used as a filter");
  if (["integer", "float"].includes(field.type)) {
    const value = Number(raw);
    if (!Number.isFinite(value)) return fail("must be a number");
    if (field.type === "integer" && !Number.isInteger(value)) return fail("must be an integer");
    return pass(value);
  }
  if (field.type === "boolean") {
    if (raw === "true") return pass(true);
    if (raw === "false") return pass(false);
    return fail("must be true or false");
  }
  if (field.type === "datetime") {
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return fail("must be a valid datetime");
    return pass(date);
  }
  return coerceFieldValue({ ...field, required: true }, raw);
}

/**
 * Validates every declared field present in `data`. When `partial` is false,
 * required fields must be present (null is only allowed when the field is optional).
 * Returns a list of { field, message } errors.
 */
export function validateRecord(model, data, { partial = false } = {}) {
  const errors = [];
  for (const [key, field] of Object.entries(model.fields)) {
    const provided = Object.prototype.hasOwnProperty.call(data, key);
    if (!provided) {
      if (!partial && field.required && !field.readonly) errors.push({ field: key, message: "is required" });
      continue;
    }
    const result = coerceFieldValue(field, data[key]);
    if (!result.ok) errors.push({ field: key, message: result.message });
  }
  return errors;
}

export function assertValidRecord(model, data, options = {}) {
  const errors = validateRecord(model, data, options);
  return errors;
}
