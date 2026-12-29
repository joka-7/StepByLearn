/** The link another app opens the new-course form with. */

/** Hebrew takes six characters a letter in a URL; this is room for both fields in full. */
const MAX_HASH_LENGTH = 10_000;
export const MAX_TOPIC_LENGTH = 200;
export const MAX_BACKGROUND_LENGTH = 1_000;

/** Control characters other than line breaks, and invisible ones that reorder text. */
const UNSAFE_CHARS =
  // eslint-disable-next-line no-control-regex -- finding control characters is the point
  /[\u0000-\u0009\u000B-\u001F\u007F\u200B\u202A-\u202E\u2060\u2066-\u2069\uFEFF]+/g;

/** What a link may fill in. Nothing is generated or saved until the learner asks for it. */
export interface CourseLink {
  readonly topic: string;
  /** Empty when the link gives none. */
  readonly background: string;
}

/** Reads `#course=1&topic=…&background=…`. Null for anything that is not a valid version-1 link. */
export function parseCourseLink(hash: string): CourseLink | null {
  if (!hash.startsWith("#") || hash.length > MAX_HASH_LENGTH) return null;
  const params = new URLSearchParams(hash.slice(1));
  if (params.get("course") !== "1") return null;
  const read = (name: string) => (params.get(name) ?? "").replace(UNSAFE_CHARS, " ").trim();
  const topic = read("topic").replace(/\s+/g, " ").slice(0, MAX_TOPIC_LENGTH);
  return topic ? { topic, background: read("background").slice(0, MAX_BACKGROUND_LENGTH) } : null;
}
