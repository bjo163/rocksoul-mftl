import crypto, { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  if (typeof password !== "string") {
    throw new TypeError("Password must be a string");
  }
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

export function verifyPassword(password, salt, expectedHash) {
  if (typeof password !== "string" || typeof salt !== "string" || typeof expectedHash !== "string") {
    return false;
  }
  try {
    const hash = scryptSync(password, salt, 64).toString("hex");
    const actual = Buffer.from(hash, "hex");
    const expected = Buffer.from(expectedHash, "hex");
    if (actual.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function generateToken(bytes = 32) {
  return randomBytes(bytes).toString("hex");
}
