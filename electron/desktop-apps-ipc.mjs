// Reads and acts on the Desktop Apps list a bot wrote through server/desktop-apps-store.ts: both processes agree on
// the same file, under the same data directory (desktopDataDir() in main.mjs), so no IPC of any kind runs between
// them for this. Main only ever opens, reveals or forgets an entry — it never writes a new one; that is the server's
// job alone, since only the server can check a bot's own claim against this computer's allowed install locations.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Mirrors allowedRoots()/withinRoots() in server/desktop-apps-store.ts: that module only ever lets a bot write a
// path in one of these places, but this file is read straight off disk, so a record edited by anything else still
// only ever gets opened or revealed from one of them, never an arbitrary path.
function allowedRoots(platform, home) {
  if (platform === "darwin") return ["/Applications", path.join(home, "Applications")];
  if (platform === "win32") {
    return [
      process.env["ProgramFiles"] ?? "C:\\Program Files",
      process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)",
      path.join(home, "AppData", "Local", "Programs"),
    ];
  }
  return ["/opt", path.join(home, ".local", "share"), path.join(home, "Applications")];
}

function withinRoots(target, roots) {
  const normalized = path.resolve(target);
  return roots.some((root) => {
    const base = path.resolve(root);
    return normalized === base || normalized.startsWith(`${base}/`) || normalized.startsWith(`${base}\\`);
  });
}

function readFile(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (parsed?.version === 1 && parsed.apps && typeof parsed.apps === "object") return parsed;
  } catch {}
  return { version: 1, apps: {} };
}

function writeFile(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, file);
}

/**
 * `guard(channel, handler)`: this computer's own page only; `shell`: Electron's (`openPath`, `showItemInFolder`);
 * `dataDir()`: the same data directory the server was started with; `exists(path)`: defaults to a real file check,
 * overridable for tests; `getFileIcon`: Electron's `app.getFileIcon`, which reads the file's own OS icon (the same
 * one Finder/Explorer already show) rather than one this app would have to draw itself.
 */
export function installDesktopApps({
  ipcMain, guard, shell, dataDir, exists = (file) => fs.existsSync(file), log = () => {}, platform = process.platform, home = os.homedir(),
  getFileIcon = () => Promise.reject(new Error("unavailable")),
}) {
  const file = () => path.join(dataDir(), "desktop-apps", "desktop-apps.json");
  const allowed = () => allowedRoots(platform, home);

  function list() {
    return Object.values(readFile(file()).apps).map((app) => ({ ...app, missing: !exists(app.path) }));
  }

  ipcMain.handle("desktop-apps:list", guard("desktop-apps:list", () => list()));

  ipcMain.handle("desktop-apps:open", guard("desktop-apps:open", async (_event, key) => {
    const app = readFile(file()).apps[typeof key === "string" ? key : ""];
    if (!app) return { ok: false, reason: "not-found" };
    if (!withinRoots(app.path, allowed())) return { ok: false, reason: "not-found" };
    if (!exists(app.path)) return { ok: false, reason: "missing" };
    const error = await shell.openPath(app.path);
    if (error) { log(`desktop app open failed: ${error}`); return { ok: false, reason: "failed" }; }
    return { ok: true };
  }));

  ipcMain.handle("desktop-apps:icon", guard("desktop-apps:icon", async (_event, key) => {
    const app = readFile(file()).apps[typeof key === "string" ? key : ""];
    if (!app || !withinRoots(app.path, allowed()) || !exists(app.path)) return null;
    try {
      // Electron supports size "large" only on Windows and Linux. On macOS it hits a NOTREACHED in Chromium's
      // icon loader (IconLoader::ReadIcon) and the whole app quits, which no try/catch here can stop.
      const icon = await getFileIcon(app.path, { size: platform === "darwin" ? "normal" : "large" });
      return icon.isEmpty() ? null : icon.toDataURL();
    } catch (error) {
      log(`desktop app icon failed: ${error?.message ?? error}`);
      return null;
    }
  }));

  ipcMain.handle("desktop-apps:reveal", guard("desktop-apps:reveal", (_event, key) => {
    const app = readFile(file()).apps[typeof key === "string" ? key : ""];
    if (!app || !withinRoots(app.path, allowed())) return false;
    shell.showItemInFolder(app.path);
    return true;
  }));

  // Only the person's own page calls this, never a bot, so there is no ownership to check here: a bot that wants to
  // forget a record of its own goes through the server's forgetDesktopApp instead (not yet a tool any bot can call).
  ipcMain.handle("desktop-apps:forget", guard("desktop-apps:forget", (_event, key) => {
    const data = readFile(file());
    if (!data.apps[typeof key === "string" ? key : ""]) return false;
    delete data.apps[key];
    writeFile(file(), data);
    return true;
  }));

  return { list };
}
