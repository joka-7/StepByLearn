import { describe, expect, it } from "vitest";
import { JsonHealingError } from "../ai/jsonHealer";
import { MissingApiKeyError } from "../ai/strategy";
import { PathExportError } from "../services/pathExport";
import { DriveSyncError } from "../sync/driveDocument";
import { describeError } from "./errors";
import { strings } from "./strings";

describe("describeError", () => {
  const t = strings.he;

  it.each([
    ["a missing key", new MissingApiKeyError(), t.errMissingKey],
    ["an unreadable AI answer", new JsonHealingError("raw", "text"), t.errUnreadableAnswer],
    ["being offline", new DriveSyncError("x", { code: "offline" }), t.errOffline],
    ["a deleted course", new PathExportError("x", { kind: "deleted" }), t.exportDeleted],
    ["an empty course", new PathExportError("x", { kind: "empty" }), t.exportEmpty],
    [
      "too many steps",
      new PathExportError("x", { kind: "too-many", max: 200, actual: 250 }),
      t.exportTooMany(200, 250),
    ],
    ["a provider's own message", new Error("429 rate limited"), "429 rate limited"],
    ["something that is not an error", "boom", t.generationFailedFallback],
    ["an error with no message", new Error(""), t.generationFailedFallback],
  ])("describes %s", (_name, err, expected) => {
    expect(describeError(err, t)).toBe(expected);
  });
});
