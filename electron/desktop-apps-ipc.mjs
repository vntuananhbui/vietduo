// Reads and acts on the Desktop Apps list a bot wrote through server/desktop-apps-store.ts: both processes agree on
// the same file, under the same data directory (desktopDataDir() in main.mjs), so no IPC of any kind runs between
// them for this. Main only ever opens, reveals or forgets an entry — it never writes a new one; that is the server's
// job alone, since only the server can check a bot's own claim against this computer's allowed install locations.
import fs from "node:fs";
import path from "node:path";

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
 * overridable for tests.
 */
export function installDesktopApps({ ipcMain, guard, shell, dataDir, exists = (file) => fs.existsSync(file), log = () => {} }) {
  const file = () => path.join(dataDir(), "desktop-apps", "desktop-apps.json");

  function list() {
    return Object.values(readFile(file()).apps).map((app) => ({ ...app, missing: !exists(app.path) }));
  }

  ipcMain.handle("desktop-apps:list", guard("desktop-apps:list", () => list()));

  ipcMain.handle("desktop-apps:open", guard("desktop-apps:open", async (_event, key) => {
    const app = readFile(file()).apps[typeof key === "string" ? key : ""];
    if (!app) return { ok: false, reason: "not-found" };
    if (!exists(app.path)) return { ok: false, reason: "missing" };
    const error = await shell.openPath(app.path);
    if (error) { log(`desktop app open failed: ${error}`); return { ok: false, reason: "failed" }; }
    return { ok: true };
  }));

  ipcMain.handle("desktop-apps:reveal", guard("desktop-apps:reveal", (_event, key) => {
    const app = readFile(file()).apps[typeof key === "string" ? key : ""];
    if (!app) return false;
    shell.showItemInFolder(app.path);
    return true;
  }));

  // The person may forget any record; a bot may forget only the one it added itself (checked the same way as the
  // server's own forgetDesktopApp, so both paths agree on ownership).
  ipcMain.handle("desktop-apps:forget", guard("desktop-apps:forget", (_event, key) => {
    const data = readFile(file());
    if (!data.apps[typeof key === "string" ? key : ""]) return false;
    delete data.apps[key];
    writeFile(file(), data);
    return true;
  }));

  return { list };
}
