import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { desktopAppKey, desktopAppsFile, forgetDesktopApp, listDesktopApps, registerDesktopApp } from "./desktop-apps-store.ts";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "vd-desktop-apps-"));
  const dataDir = join(root, "data");
  const home = join(root, "home");
  mkdirSync(join(home, "Applications"), { recursive: true });
  mkdirSync("/tmp", { recursive: true });
  const appPath = join(home, "Applications", "Example.app");
  mkdirSync(appPath, { recursive: true });
  return { dataDir, home, appPath };
}

describe("registerDesktopApp", () => {
  it("accepts a real .app inside an allowed root, keyed by its resolved path", () => {
    const { dataDir, home, appPath } = fixture();
    const result = registerDesktopApp(dataDir, { name: "Example", version: "1.0", path: appPath }, "bot-1", { platform: "darwin", home });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    expect(result.record.key).toBe(desktopAppKey(appPath));
    expect(result.record.path).toBe(appPath);
    expect(result.record.botId).toBe("bot-1");
    expect(listDesktopApps(dataDir)).toEqual([result.record]);
  });

  it("refuses a path outside the allowed roots, even a real .app", () => {
    const { dataDir, home } = fixture();
    const outside = join("/tmp", "Outside.app");
    mkdirSync(outside, { recursive: true });
    const result = registerDesktopApp(dataDir, { name: "Outside", path: outside }, "bot-1", { platform: "darwin", home });
    expect(result).toEqual({ ok: false, reason: "not-allowed" });
  });

  it("refuses a relative path, a missing file, a non-.app file on macOS, and an empty name", () => {
    const { dataDir, home, appPath } = fixture();
    expect(registerDesktopApp(dataDir, { name: "X", path: "Example.app" }, "b", { platform: "darwin", home })).toEqual({ ok: false, reason: "invalid-path" });
    expect(registerDesktopApp(dataDir, { name: "X", path: join(home, "Applications", "Nope.app") }, "b", { platform: "darwin", home })).toEqual({ ok: false, reason: "not-found" });
    const plainFile = join(home, "Applications", "notes.txt");
    writeFileSync(plainFile, "hi");
    expect(registerDesktopApp(dataDir, { name: "X", path: plainFile }, "b", { platform: "darwin", home })).toEqual({ ok: false, reason: "not-allowed" });
    expect(registerDesktopApp(dataDir, { name: "  ", path: appPath }, "b", { platform: "darwin", home })).toEqual({ ok: false, reason: "invalid-name" });
  });

  it("registering the same path again replaces the record, keyed the same way", () => {
    const { dataDir, home, appPath } = fixture();
    const first = registerDesktopApp(dataDir, { name: "Example", version: "1.0", path: appPath }, "bot-1", { platform: "darwin", home });
    const second = registerDesktopApp(dataDir, { name: "Example", version: "2.0", path: appPath }, "bot-1", { platform: "darwin", home });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) throw new Error("unreachable");
    expect(first.record.key).toBe(second.record.key);
    expect(listDesktopApps(dataDir)).toEqual([second.record]);
  });

  it("trims and limits name, description, version and notes", () => {
    const { dataDir, home, appPath } = fixture();
    const result = registerDesktopApp(dataDir, { name: "  Example  ", description: "x".repeat(3000), version: " 1.0 ", notes: "  ok  ", path: appPath }, "bot-1", { platform: "darwin", home });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    expect(result.record.name).toBe("Example");
    expect(result.record.version).toBe("1.0");
    expect(result.record.notes).toBe("ok");
    expect(result.record.description?.length).toBe(2000);
  });

  it("writes the shared file at the exact path the desktop app reads", () => {
    const { dataDir, home, appPath } = fixture();
    registerDesktopApp(dataDir, { name: "Example", path: appPath }, "bot-1", { platform: "darwin", home });
    const text = readFileSync(desktopAppsFile(dataDir), "utf8");
    expect(JSON.parse(text).apps).toHaveProperty(desktopAppKey(appPath));
  });
});

describe("forgetDesktopApp", () => {
  it("a bot forgets only its own record; the person (null) forgets any", () => {
    const { dataDir, home, appPath } = fixture();
    const { record } = registerDesktopApp(dataDir, { name: "Example", path: appPath }, "bot-1", { platform: "darwin", home }) as { record: { key: string } };
    expect(forgetDesktopApp(dataDir, record.key, "bot-2")).toBe(false);
    expect(listDesktopApps(dataDir)).toHaveLength(1);
    expect(forgetDesktopApp(dataDir, record.key, "bot-1")).toBe(true);
    expect(listDesktopApps(dataDir)).toHaveLength(0);
  });

  it("the person removes a record whatever bot added it", () => {
    const { dataDir, home, appPath } = fixture();
    const { record } = registerDesktopApp(dataDir, { name: "Example", path: appPath }, "bot-1", { platform: "darwin", home }) as { record: { key: string } };
    expect(forgetDesktopApp(dataDir, record.key, null)).toBe(true);
    expect(listDesktopApps(dataDir)).toHaveLength(0);
  });

  it("forgetting a key nobody has does nothing", () => {
    const { dataDir } = fixture();
    expect(forgetDesktopApp(dataDir, "nope", null)).toBe(false);
  });
});
