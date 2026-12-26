import { AdminServiceError } from "../addons/base/errors.mjs";

export function registerErrorHandling(app) {
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_request, body, done) => {
    if (!body || !body.trim()) return done(null, {});
    try {
      done(null, JSON.parse(body));
    } catch (error) {
      done(new AdminServiceError(400, "invalid_json", "Request body must be valid JSON."));
    }
  });

  app.setNotFoundHandler((_request, reply) => {
    return reply.code(404).send({ error: "not_found" });
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AdminServiceError) {
      return reply.code(error.status).send({
        error: error.code,
        message: error.message,
        details: error.details,
      });
    }

    if (error?.code === "FST_ERR_CTP_BODY_TOO_LARGE" || error?.statusCode === 413) {
      return reply.code(413).send({
        error: "body_too_large",
        message: "Request body exceeds the configured limit.",
      });
    }

    if (error?.code === "FST_ERR_CTP_INVALID_JSON_BODY") {
      return reply.code(400).send({
        error: "invalid_json",
        message: "Request body must be valid JSON.",
      });
    }

    console.error("admin_api_error", error instanceof Error ? error.message : String(error));
    return reply.code(500).send({ error: "internal_error" });
  });
}
