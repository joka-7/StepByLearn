import type { ExtraLink, LinkNote, StepExplanation } from "./types";
import { toSafeUrl } from "./urls";

/** Caps that keep a hostile or runaway reply (or a synced file) from filling the screen or storage. */
const MAX_SUMMARY = 4000;
const MAX_NOTE = 1200;
const MAX_TITLE = 200;
const MAX_LINKS = 12;

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseLinkNote(value: unknown): LinkNote | null {
  if (!isRecord(value)) return null;
  const url = toSafeUrl(value.url);
  const note = text(value.note, MAX_NOTE);
  return url && note ? { url, note } : null;
}

function parseExtraLink(value: unknown): ExtraLink | null {
  if (!isRecord(value)) return null;
  const url = toSafeUrl(value.url);
  if (!url) return null;
  return { title: text(value.title, MAX_TITLE) || url, url, note: text(value.note, MAX_NOTE) };
}

function parseList<T>(value: unknown, parse: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(parse)
    .filter((item): item is T => item !== null)
    .slice(0, MAX_LINKS);
}

/**
 * Read an explanation from a source we don't control (an AI reply, a Drive file).
 * Null when there is no summary: nothing useful to show. Links that are not
 * http(s) are dropped.
 */
export function parseExplanation(value: unknown): StepExplanation | null {
  if (!isRecord(value)) return null;
  const summary = text(value.summary, MAX_SUMMARY);
  if (!summary) return null;
  return {
    summary,
    linkNotes: parseList(value.linkNotes, parseLinkNote),
    extraLinks: parseList(value.extraLinks, parseExtraLink),
  };
}
