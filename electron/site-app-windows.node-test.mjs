import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { siteKey } from "./site-link.mjs";
import {
  SITE_WINDOW_MIN, SITE_WINDOW_SIZE, createSiteWindowSizes, installSiteAppWindows, isSiteWindow, siteWindowSize, siteWindowUrl,
} from "./site-app-windows.mjs";

const ID1 = "pa_1";
const ID2 = "pa_2";
const KEY = siteKey(ID1);
const URL1 = "https://example-app.netlify.app/dash";

test("a site's window only ever opens a plain https address", () => {
  assert.equal(siteWindowUrl(URL1), URL1);
  assert.equal(siteWindowUrl("http://example.com/"), null);
  assert.equal(siteWindowUrl("file:///etc/passwd"), null);
  assert.equal(siteWindowUrl("javascript:alert(1)"), null);
  assert.equal(siteWindowUrl(null), null);
  assert.equal(siteWindowUrl(7), null);
});

test("a window opens at its remembered size, within the largest screen", () => {
  assert.deepEqual(siteWindowSize(null, [{ width: 1440, height: 900 }]), SITE_WINDOW_SIZE);
  assert.deepEqual(siteWindowSize(null, [{ width: 800, height: 600 }]), { width: 800, height: 600 });
  assert.deepEqual(siteWindowSize({ width: 900.4, height: 500 }, [{ width: 1440, height: 900 }]), { width: 900, height: 500 });
  assert.deepEqual(siteWindowSize({ width: 5000, height: 10 }, [{ width: 1440, height: 900 }, { width: 2560, height: 1400 }]), { width: 2560, height: SITE_WINDOW_MIN.height });
});

test("sizes are kept per site, the newest hundred, in their own file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vd-site-windows-"));
  const file = path.join(dir, "site-windows.json");
  const sizes = createSiteWindowSizes({ file: () => file });
  sizes.set(KEY, { width: 900.6, height: 700 });
  sizes.set("not a key", { width: 1, height: 1 });
  assert.deepEqual(sizes.get(KEY), { width: 901, height: 700 });
  for (let n = 0; n < 120; n += 1) sizes.set(siteKey(`many-${n}`), { width: 500, height: 500 });
  assert.equal(sizes.get(KEY), null);
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(file, "utf8"))).length, 100);
});

class FakeContents extends EventEmitter {
  constructor() { super(); this.opener = null; }
  setWindowOpenHandler(handler) { this.opener = handler; }
}
class FakeWindow extends EventEmitter {
  static made = [];
  constructor(options) {
    super();
    this.options = options;
    this.webContents = new FakeContents();
    this.destroyed = false;
    this.loaded = null;
    this.focused = 0;
    this.bounds = { x: 0, y: 0, width: options.width, height: options.height };
    FakeWindow.made.push(this);
  }
  loadURL(url) { this.loaded = url; return Promise.resolve(); }
  isDestroyed() { return this.destroyed; }
  isMinimized() { return false; }
  isMaximized() { return false; }
  isFullScreen() { return false; }
  restore() {}
  show() {}
  focus() { this.focused += 1; }
  getNormalBounds() { return this.bounds; }
  setAppDetails(details) { this.appDetails = details; }
  close() { this.emit("close"); this.destroyed = true; this.emit("closed"); }
}

function install(overrides = {}) {
  FakeWindow.made = [];
  const handlers = new Map();
  const saved = new Map();
  const installed = new Map([[KEY, { url: URL1, title: "Dash" }]]);
  const external = [], refused = [];
  const ipcMain = { handle: (channel, handler) => handlers.set(channel, handler) };
  const result = installSiteAppWindows({
    ipcMain,
    guard: (channel, handler) => (event, ...args) => {
      if (event.page === "other") { refused.push(channel); throw new Error("refused"); }
      return handler(event, ...args);
    },
    BrowserWindow: FakeWindow,
    senderOrigin: (event) => event.origin,
    webPreferences: () => ({ contextIsolation: true, sandbox: true, nodeIntegration: false }),
    openExternal: async (url) => { external.push(url); },
    sizes: { get: (key) => saved.get(key) ?? null, set: (key, size) => saved.set(key, size) },
    workAreas: () => [{ width: 1440, height: 900 }],
    resolve: (key) => installed.get(key) ?? null,
    ...overrides,
  });
  const call = (channel, event, ...args) => handlers.get(channel)(event, ...args);
  return { result, call, saved, external, refused, installed };
}

const fromMain = { origin: "http://127.0.0.1:8799" };

test("opens one window per site, with no preload at all, and focuses it again", async () => {
  const { call, result } = install();
  assert.equal(await call("site-apps:open-window", fromMain, ID1), true);
  const [win] = FakeWindow.made;
  assert.equal(win.loaded, URL1);
  assert.deepEqual(win.options.webPreferences, { contextIsolation: true, sandbox: true, nodeIntegration: false });
  assert.equal("preload" in win.options.webPreferences, false);
  assert.equal(win.options.show, false);
  assert.ok(isSiteWindow(win));
  assert.equal(await call("site-apps:open-window", fromMain, ID1), true);
  assert.equal(FakeWindow.made.length, 1);
  assert.equal(win.focused, 1);
  assert.equal(result.windows().length, 1);
});

test("refuses a key nobody installed, a bad key, an unknown origin and a page the guard turns away", async () => {
  const { call, refused } = install();
  assert.equal(await call("site-apps:open-window", fromMain, ID2), false);
  assert.equal(await call("site-apps:open-window", fromMain, 123), false);
  assert.equal(await call("site-apps:open-window", { origin: null }, ID1), false);
  assert.throws(() => call("site-apps:open-window", { page: "other", origin: "https://evil.example" }, ID1));
  assert.deepEqual(refused, ["site-apps:open-window"]);
  assert.equal(FakeWindow.made.length, 0);
});

test("remembers the window's size as it closes", async () => {
  const { call, saved } = install();
  await call("site-apps:open-window", fromMain, ID1);
  const [win] = FakeWindow.made;
  win.bounds = { x: 10, y: 10, width: 820, height: 640 };
  win.close();
  assert.deepEqual(saved.get(KEY), { x: 10, y: 10, width: 820, height: 640 });
});

test("stays on the site's own origin; any other address, or a new window, leaves for the browser", async () => {
  const { call, external } = install();
  await call("site-apps:open-window", fromMain, ID1);
  const { webContents } = FakeWindow.made[0];
  assert.deepEqual(webContents.opener({ url: "https://example-app.netlify.app/other" }), { action: "deny" });
  assert.deepEqual(webContents.opener({ url: "file:///etc/passwd" }), { action: "deny" });
  webContents.emit("did-finish-load"); // settled: from here on, only the landed-on origin is allowed
  let prevented = 0;
  const event = { preventDefault: () => { prevented += 1; } };
  webContents.emit("will-navigate", event, "https://example-app.netlify.app/settings");
  webContents.emit("will-navigate", event, "https://elsewhere.example/");
  webContents.emit("will-redirect", event, "http://127.0.0.1:8799/");
  assert.equal(prevented, 2);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(external, ["https://example-app.netlify.app/other", "https://elsewhere.example/", "http://127.0.0.1:8799/"]);
});

test("a failed main-frame load shows a local error page that can retry or leave for the browser", async () => {
  const { call } = install();
  await call("site-apps:open-window", fromMain, ID1);
  const { webContents } = FakeWindow.made[0];
  const [win] = FakeWindow.made;
  webContents.emit("did-fail-load", {}, -3, "aborted", URL1, true);
  assert.equal(win.loaded, URL1); // ERR_ABORTED, from a pre-empting navigation, shows nothing
  webContents.emit("did-fail-load", {}, -106, "no internet", URL1, true);
  assert.match(win.loaded, /^data:text\/html;charset=utf-8,/);
  assert.match(decodeURIComponent(win.loaded), new RegExp(URL1.replace(/[./]/g, "\\$&")));
  webContents.emit("did-fail-load", {}, -106, "no internet", "https://ads.example/frame", false);
  assert.match(win.loaded, /^data:text\/html;charset=utf-8,/); // a subframe's own failure changes nothing here
});

test("a launcher's site opens in its own window once the app is ready, never in the main window", async () => {
  const { createSiteLaunches } = await import("./site-launches.mjs");
  const later = [];
  const launches = createSiteLaunches({ later: (run) => { later.push(run); } });
  launches.fromUrl(`vietduo://site/${KEY}?window=1`);
  let up = false;
  install({ launches, ready: () => up });
  assert.equal(FakeWindow.made.length, 0);
  up = true;
  later.splice(0).forEach((run) => run());
  assert.equal(FakeWindow.made.length, 1);
  assert.equal(FakeWindow.made[0].loaded, URL1);
});

test("a site with no launcher yet still opens, resolved live from the server", async () => {
  const live = async (id) => (id === ID2 ? { url: "https://new-app.netlify.app/", title: "New" } : null);
  const { call } = install({ resolveUnlisted: live });
  assert.equal(await call("site-apps:open-window", fromMain, ID2), true);
  assert.equal(FakeWindow.made[0].loaded, "https://new-app.netlify.app/");
  assert.equal(await call("site-apps:open-window", fromMain, "pa_unknown"), false);
});

test("an installed site never falls back to the live lookup", async () => {
  let asked = false;
  const { call } = install({ resolveUnlisted: async () => { asked = true; return null; } });
  assert.equal(await call("site-apps:open-window", fromMain, ID1), true);
  assert.equal(asked, false);
});

test("a redirect taken before the page ever finishes loading moves the window's origin instead of being blocked", async () => {
  const { call, external } = install();
  await call("site-apps:open-window", fromMain, ID1);
  const { webContents } = FakeWindow.made[0];
  let prevented = 0;
  const event = { preventDefault: () => { prevented += 1; } };
  webContents.emit("will-redirect", event, "https://www.example-app.netlify.app/dash");
  assert.equal(prevented, 0);
  assert.equal(external.length, 0);
  // Now settled: a further redirect to the first address is fine, but anywhere else is refused, like any other page.
  webContents.emit("will-redirect", event, "https://www.example-app.netlify.app/next");
  assert.equal(prevented, 0);
  webContents.emit("did-finish-load");
  webContents.emit("will-redirect", event, "https://elsewhere.example/");
  assert.equal(prevented, 1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(external, ["https://elsewhere.example/"]);
});

test("on Windows an installed site's window takes its launcher's taskbar details", async () => {
  const details = { appId: "com.vietduo.app.siteapp.0123456789abcdef", relaunchCommand: "x", relaunchDisplayName: "Dash" };
  const { call } = install({ windowDetails: async (key) => (key === KEY ? details : null) });
  await call("site-apps:open-window", fromMain, ID1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(FakeWindow.made[0].appDetails, details);
});
