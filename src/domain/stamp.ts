const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * An untrusted timestamp in the one format `toISOString` writes, so two stamps compare correctly as
 * text. Null when it is not a real ISO date-time.
 */
export function normalizeStamp(value: unknown): string | null {
  if (typeof value !== "string" || !ISO_TIMESTAMP.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/**
 * The stamp for a new write to a record last stamped `previous`. It is never earlier than the
 * record's own history, so a device whose clock is behind another's still wins its own edits.
 */
export function nextStamp(previous: string, now: Date = new Date()): string {
  const floor = Date.parse(previous) + 1;
  return new Date(Math.max(now.getTime(), Number.isNaN(floor) ? 0 : floor)).toISOString();
}
