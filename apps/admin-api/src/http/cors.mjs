import cors from "@fastify/cors";
import { AdminServiceError } from "../addons/base/errors.mjs";

export function parseAllowedOrigins(env = process.env) {
  return new Set(
    String(env.MFTL_ADMIN_CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

export async function registerCors(app, env = process.env) {
  const allowedOrigins = parseAllowedOrigins(env);

  await app.register(cors, {
    origin(origin, callback) {
      if (!origin) return callback(null, false);
      if (allowedOrigins.has(origin)) return callback(null, true);
      return callback(new AdminServiceError(403, "origin_forbidden", "This origin is not allowed."), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "content-type",
      "authorization",
      "x-mftl-proxy-token",
      "x-mftl-auth-user",
      "x-mftl-auth-email",
      "x-mftl-auth-groups",
    ],
  });
}
