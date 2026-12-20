import assert from "node:assert/strict";
import test from "node:test";

import { siteDesktopEntry, siteDesktopEntryKey, siteMacInfoPlist, siteMacLauncherScript, siteMacPlistKey, siteWindowsShortcut, siteWindowsWindowDetails } from "./app-install/site-launchers.mjs";
import { K, PNG, linux, mac, windows } from "./site-install-test-fixture.mjs";
import { siteLauncherLink } from "./site-link.mjs";

const URL1 = "https://example-app.netlify.app/";
const ID1 = "pa_example-app-1";

test("site launchers: a 16-hex key marker, the install link, https only", () => {
  const plist = siteMacInfoPlist({ key: K(ID1), name: "Dashboard" });
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\n {2}<string>Dashboard<\/string>/);
  assert.match(plist, /<key>LSUIElement<\/key>\n {2}<true\/>/);
  assert.equal(siteMacPlistKey(plist), K(ID1));
  assert.throws(() => siteMacInfoPlist({ key: "not-a-key", name: "N" }));
  assert.equal(siteMacLauncherScript({ key: K(ID1) }),
    `#!/bin/sh\n/usr/bin/open -b 'com.vietduo.app' '${siteLauncherLink(K(ID1))}' 2>/dev/null || exec /usr/bin/open '${siteLauncherLink(K(ID1))}'\n`);
  const entry = siteDesktopEntry({ key: K(ID1), name: "Dashboard", executable: "/home/u/VietDuo.AppImage", iconPath: "/home/u/i.png" });
  assert.match(entry, new RegExp(`^X-VietDuo-SiteApp=${K(ID1)}$`, "m"));
  assert.equal(siteDesktopEntryKey(entry), K(ID1));
  assert.deepEqual(siteWindowsShortcut({ key: K(ID1), name: "Dashboard", executable: "C:\\VietDuo.exe" }),
    { target: "C:\\VietDuo.exe", args: siteLauncherLink(K(ID1)), description: "Dashboard", appUserModelId: `com.vietduo.app.siteapp.${K(ID1)}` });
  assert.equal(siteWindowsWindowDetails({ key: K(ID1), name: "Dashboard", executable: "C:\\VietDuo.exe" }).relaunchCommand, `"C:\\VietDuo.exe" ${siteLauncherLink(K(ID1))}`);
});

test("macOS: installs a bundle, resolves it synchronously right after, refuses non-https and a bad key", async () => {
  const { installer, fs, dir } = mac();
  assert.equal(await installer.installSite({ key: "bad", id: ID1, name: "Dashboard", url: URL1 }).then((r) => r.reason), "invalid-key");
  assert.equal(await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: "http://example.com" }).then((r) => r.reason), "invalid-url");
  assert.equal(await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: "javascript:alert(1)" }).then((r) => r.reason), "invalid-url");
  const result = await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1, iconPng: PNG });
  assert.equal(result.ok, true);
  assert.equal(result.site.path, `${dir}/Dashboard.app`);
  assert.equal(result.site.url, URL1);
  assert.equal(fs.text(`${dir}/Dashboard.app/Contents/Info.plist`).includes(K(ID1)), true);
  assert.equal(siteMacPlistKey(fs.text(`${dir}/Dashboard.app/Contents/Info.plist`)), K(ID1));
  assert.deepEqual(installer.resolve(K(ID1)), { url: URL1, title: "Dashboard" });
  assert.equal(installer.resolve(K("pa_nope")), null);
  assert.deepEqual(await installer.installedSites(), [{ key: K(ID1), id: ID1, name: "Dashboard", path: `${dir}/Dashboard.app`, url: URL1 }]);
});

test("macOS: installing again under the same key replaces the launcher, a name clash gets a number", async () => {
  const { installer, dir } = mac();
  await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1 });
  const second = await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard 2.0", url: `${URL1}v2` });
  assert.equal(second.site.path, `${dir}/Dashboard 2.0.app`);
  assert.equal(await installer.isInstalled(K(ID1)), true);
  const ID2 = "pa_other";
  const other = await installer.installSite({ key: K(ID2), id: ID2, name: "Dashboard 2.0", url: URL1 }); // same display name, different site
  assert.equal(other.site.path, `${dir}/Dashboard 2.0 2.app`);
});

test("macOS: uninstall trashes only this site's own bundle; a local app's bundle in the same folder is never touched", async () => {
  const { installer, fs, trashed, dir } = mac();
  await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1 });
  // A local app's bundle happens to sit in the same shared folder (same FOLDER_NAME), with a different id marker.
  await fs.mkdir(`${dir}/Notes.app/Contents`, { recursive: true });
  await fs.writeFile(`${dir}/Notes.app/Contents/Info.plist`, "<plist><dict><key>VietDuoLocalApp</key><string>la_notes</string></dict></plist>");
  const removed = await installer.uninstallSite(K(ID1));
  assert.equal(removed.removed, true);
  assert.deepEqual(trashed, [`${dir}/Dashboard.app`]);
  assert.equal(fs.entries.has(`${dir}/Notes.app`), true);
  assert.equal(installer.resolve(K(ID1)), null);
});

test("cleanup removes only sites gone from the given key list, never a local app's launcher", async () => {
  const { installer, fs, dir } = mac();
  await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1 });
  const ID2 = "pa_other";
  await installer.installSite({ key: K(ID2), id: ID2, name: "Other", url: URL1 });
  await fs.mkdir(`${dir}/Notes.app/Contents`, { recursive: true });
  await fs.writeFile(`${dir}/Notes.app/Contents/Info.plist`, "<plist><dict><key>VietDuoLocalApp</key><string>la_notes</string></dict></plist>");
  const removed = await installer.cleanup([K(ID1)]);
  assert.deepEqual(removed, [K(ID2)]);
  assert.equal(fs.entries.has(`${dir}/Dashboard.app`), true);
  assert.equal(fs.entries.has(`${dir}/Other.app`), false);
  assert.equal(fs.entries.has(`${dir}/Notes.app`), true);
});

test("a fresh installer picks up a manifest already on disk, synchronously, before any async call", async () => {
  const first = mac();
  await first.installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1 });
  const { createSiteInstaller } = await import("./app-install/site-installer.mjs");
  const reopened = createSiteInstaller({ ...first.options, readManifestSync: () => first.fs.text(first.manifestFile) ?? null });
  assert.deepEqual(reopened.resolve(K(ID1)), { url: URL1, title: "Dashboard" });
});

test("Windows: a shortcut with the site's own AppUserModelId, taskbar details only for an installed key", async () => {
  const { installer, shortcuts, fs, dir } = windows();
  await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1, iconPng: PNG });
  const [, , opts] = shortcuts.at(-1);
  assert.equal(opts.appUserModelId, `com.vietduo.app.siteapp.${K(ID1)}`);
  assert.equal(opts.args, siteLauncherLink(K(ID1)));
  assert.equal(fs.entries.has(`${dir}\\Dashboard.lnk`), true);
  assert.deepEqual(await installer.windowDetails(K(ID1)), {
    appId: `com.vietduo.app.siteapp.${K(ID1)}`, appIconPath: opts.icon, appIconIndex: 0,
    relaunchCommand: `"C:\\Users\\u\\AppData\\Local\\Programs\\VietDuo\\VietDuo.exe" ${siteLauncherLink(K(ID1))}`, relaunchDisplayName: "Dashboard",
  });
  assert.equal(await installer.windowDetails(K("pa_nope")), null);
});

test("Linux: a desktop entry with the site's id marker and the real executable", async () => {
  const { installer, fs, dir } = linux();
  const result = await installer.installSite({ key: K(ID1), id: ID1, name: "Dashboard", url: URL1 });
  assert.equal(result.site.path, `${dir}/vietduo-site-${K(ID1)}.desktop`);
  const entry = fs.text(result.site.path);
  assert.match(entry, new RegExp(`Exec="/home/u/Apps/VietDuo\\.AppImage" "${siteLauncherLink(K(ID1)).replace(/[/?.]/g, "\\$&")}"`));
  assert.equal(siteDesktopEntryKey(entry), K(ID1));
});

test("disabled when this computer can't install launchers", async () => {
  const { installer } = mac({ enabled: false });
  assert.equal(installer.available(), false);
  assert.deepEqual(await installer.installSite({ key: K(ID1), id: ID1, name: "D", url: URL1 }), { ok: false, reason: "unavailable" });
  assert.deepEqual(await installer.installedSites(), []);
});
