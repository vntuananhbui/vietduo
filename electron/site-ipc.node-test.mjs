import assert from "node:assert/strict";
import test from "node:test";

import { installSiteInstall } from "./app-install/site-ipc.mjs";

function setup(resolveMap) {
  const handlers = new Map();
  const installed = [];
  const ipcMain = { handle: (channel, handler) => handlers.set(channel, handler) };
  const installer = {
    installSite: async (input) => { installed.push(input); return { ok: true, site: { key: input.key, id: input.id, name: input.name, url: input.url } }; },
    uninstallSite: async (key) => ({ ok: true, removed: true, key }),
    installedSites: async () => [],
    available: () => true,
    cleanup: async (keys) => keys,
  };
  installSiteInstall({ ipcMain, guard: (_channel, handler) => handler, installer, resolve: (id) => resolveMap[id] ?? null });
  return { call: (channel, ...args) => handlers.get(channel)(null, ...args), installed };
}

test("install ignores whatever url the page sent and always re-derives it from resolve(id)", async () => {
  const { call, installed } = setup({ pa_1: { url: "https://real.example.netlify.app/", title: "Real Dashboard", access: "public" } });
  const result = await call("site-install:install", { id: "pa_1", name: "Fake Name", url: "https://evil.example/", iconPng: new Uint8Array([1]) });
  assert.equal(result.ok, true);
  assert.equal(installed[0].url, "https://real.example.netlify.app/");
  assert.equal(installed[0].name, "Real Dashboard");
  assert.equal(installed.length, 1);
});

test("refuses an id resolve() does not know, and an empty or oversized id", async () => {
  const { call } = setup({});
  assert.deepEqual(await call("site-install:install", { id: "pa_unknown" }), { ok: false, reason: "not-installable" });
  assert.deepEqual(await call("site-install:install", {}), { ok: false, reason: "invalid-id" });
  assert.deepEqual(await call("site-install:install", { id: 7 }), { ok: false, reason: "invalid-id" });
});

test("refuses an app that is taken down, not yet live, or not public/link", async () => {
  const { call } = setup({
    down: { url: "https://x/", title: "X", access: "public", status: "taken_down" },
    draft: { url: "https://x/", title: "X", access: "public", status: "not_live" },
    owner: { url: "https://x/", title: "X", access: "owner" },
    team: { url: "https://x/", title: "X", access: "netlify-team" },
    unknown: { url: "https://x/", title: "X", access: "unknown" },
    ok: { url: "https://x/", title: "X", access: "link" },
  });
  for (const id of ["down", "draft", "owner", "team", "unknown"]) {
    assert.deepEqual(await call("site-install:install", { id }), { ok: false, reason: "not-installable" }, id);
  }
  assert.equal((await call("site-install:install", { id: "ok" })).ok, true);
});

test("uninstall and cleanup turn published ids into the same site key the install used", async () => {
  const { call, installed } = setup({ pa_1: { url: "https://x/", title: "X", access: "public" } });
  await call("site-install:install", { id: "pa_1" });
  const key = installed[0].key;
  assert.deepEqual(await call("site-install:uninstall", "pa_1"), { ok: true, removed: true, key });
  assert.deepEqual(await call("site-install:cleanup", ["pa_1"]), [key]);
  assert.deepEqual(await call("site-install:cleanup", "not-an-array"), []);
  assert.deepEqual(await call("site-install:cleanup", [1, 2]), []);
});

test("list reports availability and the installed sites as given", async () => {
  const { call } = setup({});
  assert.deepEqual(await call("site-install:list"), { available: true, sites: [] });
});
