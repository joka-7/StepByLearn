/** Minutes in a duration label such as "45 minutes", "1 hour", "1.5 hours" or "90 min"; null if unreadable. */
export function parseMinutes(label: string): number | null {
  const match = /(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/i.exec(
    label,
  );
  const amount = match?.[1];
  const unit = match?.[2];
  if (amount === undefined || unit === undefined) return null;
  const value = Number(amount.replace(",", "."));
  return unit.toLowerCase().startsWith("h") ? value * 60 : value;
}

/** How far a step may stray from the requested length before the learner is warned (a factor each way). */
const DURATION_TOLERANCE = 1.5;

/**
 * True when a step's stated length is clearly not what was asked for (more than
 * 1.5× longer or shorter). A label that cannot be read is never flagged: the
 * check must not cry wolf over wording it does not understand.
 */
export function isDurationOffTarget(actual: string, requested: string): boolean {
  const actualMinutes = parseMinutes(actual);
  const requestedMinutes = parseMinutes(requested);
  if (actualMinutes === null || requestedMinutes === null || requestedMinutes <= 0) return false;
  return (
    actualMinutes > requestedMinutes * DURATION_TOLERANCE ||
    actualMinutes < requestedMinutes / DURATION_TOLERANCE
  );
}
