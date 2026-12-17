// Every failure the package reports is a WaError: a stable code, an HTTP
// status for the API, a plain message, and optional details for the caller.
export class WaError extends Error {
  constructor(code, status, message, details) {
    super(message);
    this.name = 'WaError';
    this.code = code;
    this.status = status;
    if (details) this.details = details;
  }

  toJSON() {
    return { code: this.code, message: this.message, ...(this.details ? { details: this.details } : {}) };
  }
}

export const badInput = (message, details) => new WaError('BAD_INPUT', 400, message, details);
export const unauthorized = (message = 'Missing or wrong API token') => new WaError('UNAUTHORIZED', 401, message);
export const accessDenied = (message, details) => new WaError('ACCESS_DENIED', 403, message, details);
export const sendDisabled = () =>
  new WaError('SEND_DISABLED', 403, 'Sending is turned off in the config (send.enabled is false)');
export const notFound = (message, details) => new WaError('NOT_FOUND', 404, message, details);
export const notLoggedIn = (state) =>
  new WaError('NOT_LOGGED_IN', 409, `WhatsApp is not connected (state: ${state}). Log in with whatsapp_login.`, { state });
export const rateLimited = (retryAfterMs, reason) =>
  new WaError('RATE_LIMITED', 429, `Send rate limit reached (${reason}); retry in ${Math.ceil(retryAfterMs / 1000)} s`, {
    retryAfterMs,
    reason,
  });
export const upstream = (message, cause) => {
  const err = new WaError('WHATSAPP_ERROR', 502, message);
  err.cause = cause;
  return err;
};

// Wrap anything thrown below us so it carries context on the way up.
export function wrap(err, context) {
  if (err instanceof WaError) return err;
  return upstream(`${context}: ${err?.message || err}`, err);
}
