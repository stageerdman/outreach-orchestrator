// The one place errors leave the package. Expected failures (WaError) pass
// through as they are; anything else is a bug: logged with a trace id and
// answered as INTERNAL with that id, so a user report leads to the log line.
import { WaError } from './errors.js';
import { logger, newTraceId } from './log.js';

const log = logger('report');

export function reportError(err, context) {
  if (err instanceof WaError) {
    if (err.status >= 500) log.warn('Request failed', { ...context, err, cause: err.cause?.message });
    return err;
  }
  const traceId = newTraceId();
  log.error('Unexpected error', { ...context, traceId, err });
  return new WaError('INTERNAL', 500, `Internal error (trace ${traceId}); see the server log`, { traceId });
}
