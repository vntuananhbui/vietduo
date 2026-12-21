import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { installDesktopApps } from "./desktop-apps-ipc.mjs";

function fixture(records = {}, { missingPaths = new Set(), getFileIcon, platform = "darwin", home = "/Users/test" } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "vd-desktop-apps-ipc-"));
  const file = path.join(dataDir, "desktop-apps", "desktop-apps.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ version: 1, apps: records }));
  const handlers = new Map();
  const refused = [];
  const shellLog = { opened: [], revealed: [] };
  const ipcMain = { handle: (channel, handler) => handlers.set(channel, handler) };
  const result = installDesktopApps({
    ipcMain,
    guard: (channel, handler) => (event, ...args) => {
      if (event?.page === "other") { refused.push(channel); throw new Error("refused"); }
      return handler(event, ...args);
    },
    shell: {
      openPath: async (p) => { shellLog.opened.push(p); return ""; },
      showItemInFolder: (p) => { shellLog.revealed.push(p); },
    },
    dataDir: () => dataDir,
    exists: (p) => !missingPaths.has(p),
    platform,
    home,
    ...(getFileIcon ? { getFileIcon } : {}),
  });
  const call = (channel, event, ...args) => handlers.get(channel)(event, ...args);
  return { dataDir, file, call, refused, shellLog, result };
}

const fromMain = { origin: "http://127.0.0.1:8799" };
const RECORD = { key: "abc123", botId: "bot-1", name: "Example", path: "/Applications/Example.app", addedAt: 1 };

test("lists every registered app, marking one whose file is gone", async () => {
  const { call } = fixture({ abc123: RECORD, gone: { ...RECORD, key: "gone", path: "/Applications/Gone.app" } }, { missingPaths: new Set(["/Applications/Gone.app"]) });
  const list = await call("desktop-apps:list", fromMain);
  assert.deepEqual(list.find((a) => a.key === "abc123").missing, false);
  assert.deepEqual(list.find((a) => a.key === "gone").missing, true);
});

test("opens a known, present app, and leaves a note when Electron itself refuses", async () => {
  const { call, shellLog } = fixture({ abc123: RECORD });
  assert.deepEqual(await call("desktop-apps:open", fromMain, "abc123"), { ok: true });
  assert.deepEqual(shellLog.opened, ["/Applications/Example.app"]);
});

test("refuses to open an unknown key, or one whose file is gone", async () => {
  const { call, shellLog } = fixture({ abc123: { ...RECORD, path: "/Applications/Gone.app" } }, { missingPaths: new Set(["/Applications/Gone.app"]) });
  assert.deepEqual(await call("desktop-apps:open", fromMain, "nope"), { ok: false, reason: "not-found" });
  assert.deepEqual(await call("desktop-apps:open", fromMain, "abc123"), { ok: false, reason: "missing" });
  assert.deepEqual(shellLog.opened, []);
});

test("reveal shows the app's own folder; forget removes only that one record", async () => {
  const { call, shellLog, file } = fixture({ abc123: RECORD, other: { ...RECORD, key: "other" } });
  assert.equal(await call("desktop-apps:reveal", fromMain, "abc123"), true);
  assert.deepEqual(shellLog.revealed, ["/Applications/Example.app"]);
  assert.equal(await call("desktop-apps:forget", fromMain, "abc123"), true);
  assert.equal(await call("desktop-apps:forget", fromMain, "abc123"), false);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(file, "utf8")).apps), ["other"]);
});

test("reads a present app's own OS icon as a data URL", async () => {
  const { call } = fixture({ abc123: RECORD }, { getFileIcon: async (p) => ({ isEmpty: () => false, toDataURL: () => `data:image/png;base64,${p}` }) });
  assert.equal(await call("desktop-apps:icon", fromMain, "abc123"), "data:image/png;base64,/Applications/Example.app");
});

test("never asks for a large icon on macOS, where Electron's large size crashes the app", async () => {
  const sizes = [];
  const getFileIcon = async (_p, options) => { sizes.push(options?.size); return { isEmpty: () => false, toDataURL: () => "data:image/png;base64,x" }; };
  const { call } = fixture({ abc123: RECORD }, { getFileIcon, platform: "darwin" });
  await call("desktop-apps:icon", fromMain, "abc123");
  assert.deepEqual(sizes, ["normal"]);
});

test("still asks for a large icon on Windows and Linux", async () => {
  for (const [platform, home, appPath] of [
    ["linux", "/home/test", "/opt/Example/example"],
    ["win32", "C:\\Users\\test", "C:\\Program Files\\Example\\example.exe"],
  ]) {
    const sizes = [];
    const getFileIcon = async (_p, options) => { sizes.push(options?.size); return { isEmpty: () => false, toDataURL: () => "data:image/png;base64,x" }; };
    const { call } = fixture({ abc123: { ...RECORD, path: appPath } }, { getFileIcon, platform, home });
    assert.equal(await call("desktop-apps:icon", fromMain, "abc123"), "data:image/png;base64,x", platform);
    assert.deepEqual(sizes, ["large"], platform);
  }
});

test("has no icon for an unknown key, a missing file, an empty icon, or a path outside allowed roots", async () => {
  const { call } = fixture(
    { abc123: RECORD, gone: { ...RECORD, key: "gone", path: "/Applications/Gone.app" }, outside: { ...RECORD, key: "outside", path: "/tmp/not-an-app.app" } },
    { missingPaths: new Set(["/Applications/Gone.app"]), getFileIcon: async () => ({ isEmpty: () => true, toDataURL: () => "data:image/png;base64,x" }) },
  );
  assert.equal(await call("desktop-apps:icon", fromMain, "nope"), null);
  assert.equal(await call("desktop-apps:icon", fromMain, "gone"), null);
  assert.equal(await call("desktop-apps:icon", fromMain, "outside"), null);
  assert.equal(await call("desktop-apps:icon", fromMain, "abc123"), null);
});

test("refuses to open or reveal a record whose path sits outside this platform's allowed roots", async () => {
  const outside = { ...RECORD, key: "outside", path: "/tmp/not-an-app.app" };
  const { call, shellLog } = fixture({ outside });
  assert.deepEqual(await call("desktop-apps:open", fromMain, "outside"), { ok: false, reason: "not-found" });
  assert.equal(await call("desktop-apps:reveal", fromMain, "outside"), false);
  assert.deepEqual(shellLog.opened, []);
  assert.deepEqual(shellLog.revealed, []);
});

test("a page the guard turns away reaches none of these channels", async () => {
  const { call, refused } = fixture({ abc123: RECORD });
  const other = { page: "other" };
  for (const channel of ["desktop-apps:list", "desktop-apps:open", "desktop-apps:icon", "desktop-apps:reveal", "desktop-apps:forget"]) {
    assert.throws(() => call(channel, other, "abc123"));
  }
  assert.deepEqual(refused, ["desktop-apps:list", "desktop-apps:open", "desktop-apps:icon", "desktop-apps:reveal", "desktop-apps:forget"]);
});
