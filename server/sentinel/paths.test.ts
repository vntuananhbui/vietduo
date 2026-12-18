import { describe, expect, it } from "vitest";

import { defaultSentinelOut, isInside } from "./paths.ts";

describe("sentinel paths", () => {
  it("keeps Sentinel's files in the platform's state folder, outside the data dir", () => {
    expect(defaultSentinelOut("/Users/duo/.vietduo", "darwin", "/Users/duo", {})).toBe("/Users/duo/Library/Application Support/vietduo-sentinel");
    expect(defaultSentinelOut("/home/duo/.vietduo", "linux", "/home/duo", {})).toBe("/home/duo/.local/state/vietduo-sentinel");
    expect(defaultSentinelOut("/home/duo/.vietduo", "linux", "/home/duo", { XDG_STATE_HOME: "/var/state/duo" })).toBe("/var/state/duo/vietduo-sentinel");
    // a relative XDG_STATE_HOME is invalid by the spec and ignored
    expect(defaultSentinelOut("/home/duo/.vietduo", "linux", "/home/duo", { XDG_STATE_HOME: "state" })).toBe("/home/duo/.local/state/vietduo-sentinel");
    expect(defaultSentinelOut("C:\\Users\\duo\\.vietduo", "win32", "C:\\Users\\duo", { LOCALAPPDATA: "D:\\Local" })).toBe("D:\\Local\\vietduo-sentinel");
  });

  it("gives any other data dir its own subfolder, the same one every time", () => {
    const other = defaultSentinelOut("/srv/vd-data", "linux", "/home/duo", {});
    expect(other).toMatch(/^\/home\/duo\/\.local\/state\/vietduo-sentinel\/data-[0-9a-f]{12}$/);
    expect(defaultSentinelOut("/srv/vd-data", "linux", "/home/duo", {})).toBe(other);
    expect(defaultSentinelOut("/srv/vd-data-2", "linux", "/home/duo", {})).not.toBe(other);
  });

  it("knows when a folder is inside another", () => {
    expect(isInside("/d/vietduo/sentinel", "/d/vietduo", "linux")).toBe(true);
    expect(isInside("/d/vietduo", "/d/vietduo", "linux")).toBe(true);
    expect(isInside("/d/vd-sentinel", "/d/vietduo", "linux")).toBe(false);
    expect(isInside("/d", "/d/vietduo", "linux")).toBe(false);
    expect(isInside("C:\\d\\vietduo\\x", "C:\\d\\vietduo", "win32")).toBe(true);
    // A name that merely begins with two dots is a child; only ".." itself, or a step through it, leaves the folder.
    expect(isInside("/d/vietduo/..notes", "/d/vietduo", "linux")).toBe(true);
    expect(isInside("C:\\d\\vietduo\\..notes", "C:\\d\\vietduo", "win32")).toBe(true);
    expect(isInside("/d/vietduo/..", "/d/vietduo", "linux")).toBe(false);
    expect(isInside("/d/vietduo/../vd-other/x", "/d/vietduo", "linux")).toBe(false);
    expect(isInside("C:\\d\\vietduo\\..\\x", "C:\\d\\vietduo", "win32")).toBe(false);
  });
});
