export class AdminServiceError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = "AdminServiceError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
