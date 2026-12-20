// The channels behind installing a published app on this computer (`guard`: this computer's own page only, never a
// Cloud or server page). Security: the page names only an id; the URL and title it installs always come from
// `resolve(id)` — a fresh call to this computer's own server — never from whatever the page itself sent, so a page
// cannot install a launcher for an address of its own choosing.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createSiteInstaller } from "./site-installer.mjs";
import { siteKey } from "../site-link.mjs";

const MAX_NAME = 512;
const MAX_ID = 512;

export function installSiteInstall({ ipcMain, guard, installer, resolve }) {
  ipcMain.handle("site-install:install", guard("site-install:install", async (_event, input) => {
    const id = typeof input?.id === "string" ? input.id.slice(0, MAX_ID) : "";
    if (!id) return { ok: false, reason: "invalid-id" };
    const entry = await Promise.resolve(resolve(id)).catch(() => null);
    if (!entry || entry.status || !["public", "link"].includes(entry.access)) return { ok: false, reason: "not-installable" };
    const iconPng = input?.iconPng instanceof Uint8Array ? input.iconPng : undefined;
    const name = typeof entry.title === "string" ? entry.title.slice(0, MAX_NAME) : "";
    return installer.installSite({ key: siteKey(id), id, name, url: entry.url, iconPng });
  }));
  ipcMain.handle("site-install:uninstall", guard("site-install:uninstall", (_event, id) => installer.uninstallSite(typeof id === "string" ? siteKey(id.slice(0, MAX_ID)) : "")));
  ipcMain.handle("site-install:list", guard("site-install:list", async () => ({ available: installer.available(), sites: await installer.installedSites() })));
  // `ids`: every published app's id the page's server still lists; anything else removes nothing.
  ipcMain.handle("site-install:cleanup", guard("site-install:cleanup", (_event, ids) =>
    (Array.isArray(ids) && ids.length <= 10_000 && ids.every((id) => typeof id === "string") ? installer.cleanup(ids.map(siteKey)) : [])));
}

/** Main's wiring: the real folders, Electron's shell and image tools, and `execFile` for sips and iconutil. Reads the
 * same manifest file installer.mjs's createDesktopAppInstaller would read for the local-app kind, but under its own
 * `site-install` folder, so a startup read of one never touches the other's file. */
export function createDesktopSiteInstaller({ app, shell, nativeImage, env, platform, log }) {
  const userData = app.getPath("userData");
  const executable = platform === "linux" ? env.APPIMAGE || process.execPath : process.execPath;
  const manifestFile = path.join(userData, "site-install", "installed-sites.json");
  const installer = createSiteInstaller({
    platform,
    path,
    home: app.getPath("home"),
    userData,
    appData: platform === "win32" ? app.getPath("appData") : null,
    dataHome: env.XDG_DATA_HOME && path.isAbsolute(env.XDG_DATA_HOME) ? env.XDG_DATA_HOME : null,
    executable,
    hostBundleId: hostBundleId(platform),
    enabled: app.isPackaged,
    fs: fs.promises,
    shell,
    run: (file, args) => new Promise((resolve) => {
      execFile(file, args, { timeout: 20_000, windowsHide: true }, (error, stdout) => resolve({ code: error ? (typeof error.code === "number" ? error.code : 1) : 0, stdout: String(stdout ?? "") }));
    }),
    resizePng: (png, side) => {
      const image = nativeImage.createFromBuffer(Buffer.from(png));
      return image.isEmpty() ? null : image.resize({ width: side, height: side, quality: "best" }).toPNG();
    },
    readManifestSync: () => { try { return fs.readFileSync(manifestFile, "utf8"); } catch { return null; } },
    log,
  });
  if (installer.available()) void installer.refreshTargets().catch(() => {});
  return installer;
}

function hostBundleId(platform) {
  if (platform !== "darwin") return undefined;
  try {
    const plist = fs.readFileSync(path.resolve(process.execPath, "..", "..", "Info.plist"), "utf8");
    return /<key>CFBundleIdentifier<\/key>\s*<string>([A-Za-z0-9.-]+)<\/string>/.exec(plist)?.[1];
  } catch {
    return undefined;
  }
}
