import { describe, expect, it } from "vitest";
import filePaths from "../android/app/src/main/res/xml/file_paths.xml?raw";

describe("the Android file provider", () => {
  it("shares only the app's own cache, never the device's shared storage", () => {
    const shared = [...filePaths.matchAll(/<([\w-]+-path)\b/g)].map(([, kind]) => kind);

    expect(shared).toEqual(["cache-path"]);
  });
});
