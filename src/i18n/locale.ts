export const LOCALES = ["en", "he", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

/** Each language is named in itself, so a reader can find theirs whatever the app currently shows. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  he: "עברית",
  fr: "Français",
};

export const LOCALE_STORAGE_KEY = "stepbylearn.locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function directionOf(locale: Locale): "rtl" | "ltr" {
  return locale === "he" ? "rtl" : "ltr";
}

/** Maps a browser language tag ("he-IL", "fr-CA", legacy "iw") to a supported locale, or null. */
export function localeFromTag(tag: string): Locale | null {
  const base = tag.toLowerCase().split("-")[0];
  if (base === "he" || base === "iw") return "he";
  if (base === "fr") return "fr";
  if (base === "en") return "en";
  return null;
}

function readSaved(storage: Pick<Storage, "getItem"> | null): string | null {
  try {
    return storage?.getItem(LOCALE_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The saved choice, else the first supported browser language, else English. */
export function detectLocale(
  storage: Pick<Storage, "getItem"> | null,
  languages: readonly string[],
): Locale {
  const saved = readSaved(storage);
  if (isLocale(saved)) return saved;
  for (const tag of languages) {
    const found = localeFromTag(tag);
    if (found) return found;
  }
  return "en";
}

export function storedLocale(): Locale {
  const storage = typeof localStorage === "undefined" ? null : localStorage;
  const languages = typeof navigator === "undefined" ? [] : navigator.languages;
  return detectLocale(storage, languages);
}
