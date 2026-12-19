// Mirrors app-install-test-fixture.mjs for the site installer: the same in-memory file system, a site installer for
// each platform with its folders and effects faked, seeded with whatever the manifest file already holds.
import path from "node:path";
import { createSiteInstaller } from "./app-install/site-installer.mjs";
import { memoryFs, PNG } from "./app-install-test-fixture.mjs";
import { siteKey } from "./site-link.mjs";

export { PNG };
export const K = (id) => siteKey(id);

function readManifestSyncFrom(fs, file) {
  return () => { const e = fs.entries.get(file); return e?.type === "file" ? e.data.toString("utf8") : null; };
}

export function mac({ enabled = true } = {}) {
  const fs = memoryFs(path.posix);
  const calls = [];
  const trashed = [];
  const run = async (file, args) => {
    calls.push([file, ...args]);
    const out = file.endsWith("sips") ? args[args.indexOf("--out") + 1] : args[args.indexOf("-o") + 1];
    await fs.writeFile(out, file.endsWith("sips") ? PNG : Buffer.from("icns"));
    return { code: 0 };
  };
  const shell = { trashItem: async (p) => { trashed.push(p); await fs.rm(p, { recursive: true }); } };
  const manifestFile = "/Users/u/Library/Application Support/VietDuo/site-install/installed-sites.json";
  const options = { platform: "darwin", path: path.posix, home: "/Users/u", userData: "/Users/u/Library/Application Support/VietDuo", fs, run, shell, hostBundleId: "com.vietduo.app", enabled, readManifestSync: readManifestSyncFrom(fs, manifestFile) };
  return { fs, calls, trashed, options, installer: createSiteInstaller(options), dir: "/Users/u/Applications/VietDuo Apps", manifestFile };
}

export function windows({ executable = "C:\\Users\\u\\AppData\\Local\\Programs\\VietDuo\\VietDuo.exe" } = {}) {
  const fs = memoryFs(path.win32);
  const shortcuts = [];
  const shell = {
    writeShortcutLink(file, operation, opts) {
      if (fs.entries.get(path.win32.dirname(file))?.type !== "dir") return false;
      shortcuts.push([file, operation, opts]);
      fs.entries.set(file, { type: "file", data: Buffer.from(JSON.stringify(opts)) });
      return true;
    },
    readShortcutLink(file) { return JSON.parse(fs.text(file)); },
  };
  const manifestFile = "C:\\Users\\u\\AppData\\Roaming\\VietDuo\\site-install\\installed-sites.json";
  const options = { platform: "win32", path: path.win32, home: "C:\\Users\\u", userData: "C:\\Users\\u\\AppData\\Roaming\\VietDuo", appData: "C:\\Users\\u\\AppData\\Roaming", fs, shell, executable, resizePng: async (png) => png, readManifestSync: readManifestSyncFrom(fs, manifestFile) };
  return { fs, shortcuts, options, installer: createSiteInstaller(options), dir: "C:\\Users\\u\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\VietDuo Apps", manifestFile };
}

export function linux({ executable = "/home/u/Apps/VietDuo.AppImage" } = {}) {
  const fs = memoryFs(path.posix);
  const manifestFile = "/home/u/.config/VietDuo/site-install/installed-sites.json";
  const options = { platform: "linux", path: path.posix, home: "/home/u", userData: "/home/u/.config/VietDuo", fs, executable, readManifestSync: readManifestSyncFrom(fs, manifestFile) };
  return { fs, options, installer: createSiteInstaller(options), dir: "/home/u/.local/share/applications", manifestFile };
}
