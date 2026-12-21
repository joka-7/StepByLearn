import { describe, expect, it } from "vitest";
import { LOCALE_STORAGE_KEY, detectLocale, directionOf, isLocale, localeFromTag } from "./locale";

function storageWith(value: string | null): Pick<Storage, "getItem"> {
  return { getItem: (key) => (key === LOCALE_STORAGE_KEY ? value : null) };
}

describe("localeFromTag", () => {
  it.each([
    ["he-IL", "he"],
    ["iw", "he"],
    ["fr-CA", "fr"],
    ["FR", "fr"],
    ["en-US", "en"],
    ["de-DE", null],
    ["", null],
  ])("maps %j to %j", (tag, expected) => {
    expect(localeFromTag(tag)).toBe(expected);
  });
});

describe("isLocale", () => {
  it.each([
    ["he", true],
    ["fr", true],
    ["en", true],
    ["de", false],
    [null, false],
    [42, false],
  ])("%j is %j", (value, expected) => {
    expect(isLocale(value)).toBe(expected);
  });
});

describe("directionOf", () => {
  it.each([
    ["he", "rtl"],
    ["fr", "ltr"],
    ["en", "ltr"],
  ] as const)("%s reads %s", (locale, direction) => {
    expect(directionOf(locale)).toBe(direction);
  });
});

describe("detectLocale", () => {
  it.each([
    ["a saved choice wins over the browser", "fr", ["he-IL"], "fr"],
    ["an unknown saved value is ignored", "klingon", ["he-IL"], "he"],
    ["the first supported browser language is used", null, ["de-DE", "fr-FR", "he"], "fr"],
    ["English when nothing is supported", null, ["de-DE"], "en"],
    ["English when the browser lists nothing", null, [], "en"],
  ])("%s", (_name, saved, languages, expected) => {
    expect(detectLocale(storageWith(saved), languages)).toBe(expected);
  });

  it("falls back to the browser language when storage is unavailable", () => {
    expect(detectLocale(null, ["he"])).toBe("he");
  });

  it("falls back to the browser language when reading storage throws", () => {
    const blocked: Pick<Storage, "getItem"> = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(detectLocale(blocked, ["fr"])).toBe("fr");
  });
});
