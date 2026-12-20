// Native apps a bot built for this computer (not a show_html page, not a published web app): what VietDuo's
// "Desktop Apps" list shows. Stored in the data directory both the server and the desktop app already agree on
// (desktopDataDir() in electron/main.mjs; VIETDUO_DATA_DIR / data-dir.ts here), so the desktop app reads the exact
// file this module writes with no IPC of its own. A bot registers one; opening it, revealing it in Finder/Explorer
// and forgetting it are the desktop app's own job (it alone has shell.openPath and friends).
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

export interface DesktopAppRecord {
  key: string;
  botId: string;
  name: string;
  description?: string;
  version?: string;
  path: string;
  notes?: string;
  addedAt: number;
}

interface DesktopAppsFile {
  version: 1;
  apps: Record<string, DesktopAppRecord>;
}

const MAX_TEXT = 2000;
const MAX_NAME = 200;

export const desktopAppKey = (path: string): string => createHash("sha256").update(`vietduo-desktop-app\n${path}`).digest("hex").slice(0, 16);

export function desktopAppsFile(dataDir: string): string {
  return join(dataDir, "desktop-apps", "desktop-apps.json");
}

function readFile(dataDir: string): DesktopAppsFile {
  try {
    const parsed = JSON.parse(readFileSync(desktopAppsFile(dataDir), "utf8"));
    if (parsed?.version === 1 && parsed.apps && typeof parsed.apps === "object") return parsed;
  } catch {}
  return { version: 1, apps: {} };
}

function writeFile(dataDir: string, file: DesktopAppsFile): void {
  const target = desktopAppsFile(dataDir);
  mkdirSync(dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(file, null, 2));
  renameSync(temp, target);
}

/** Where a native app's installer may have placed it: the one thing this module checks itself, so a bot can never
 * register something outside the places a real app install ever uses on this platform. Windows and Linux get a
 * permissive first pass (their own Program Files / opt conventions vary more); macOS is checked in full. */
function allowedRoots(platform: NodeJS.Platform, home: string): string[] {
  if (platform === "darwin") return ["/Applications", join(home, "Applications")];
  if (platform === "win32") return [
    process.env["ProgramFiles"] ?? "C:\\Program Files",
    process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)",
    join(home, "AppData", "Local", "Programs"),
  ];
  return ["/opt", join(home, ".local", "share"), join(home, "Applications")];
}

function withinRoots(path: string, roots: readonly string[]): boolean {
  const normalized = resolve(path);
  return roots.some((root) => {
    const base = resolve(root);
    return normalized === base || normalized.startsWith(`${base}/`) || normalized.startsWith(`${base}\\`);
  });
}

export type RegisterDesktopAppInput = { name: string; description?: string; version?: string; path: string; notes?: string };
export type RegisterDesktopAppResult =
  | { ok: true; record: DesktopAppRecord }
  | { ok: false; reason: "invalid-name" | "invalid-path" | "not-found" | "not-allowed" };

/** `platform`/`home` default to this process's own, overridable only for tests: a bot never gets to say which
 * platform or home directory its own app install should be checked against. */
export function registerDesktopApp(
  dataDir: string,
  input: RegisterDesktopAppInput,
  botId: string,
  { platform = process.platform, home = homedir() }: { platform?: NodeJS.Platform; home?: string } = {},
): RegisterDesktopAppResult {
  const name = typeof input.name === "string" ? input.name.trim().slice(0, MAX_NAME) : "";
  if (!name) return { ok: false, reason: "invalid-name" };
  const path = typeof input.path === "string" ? input.path.trim() : "";
  if (!path || !isAbsolute(path)) return { ok: false, reason: "invalid-path" };
  if (!existsSync(path)) return { ok: false, reason: "not-found" };
  if (platform === "darwin") {
    if (!path.endsWith(".app") || !lstatSync(path).isDirectory()) return { ok: false, reason: "not-allowed" };
  }
  if (!withinRoots(path, allowedRoots(platform, home))) return { ok: false, reason: "not-allowed" };

  const key = desktopAppKey(resolve(path));
  const record: DesktopAppRecord = {
    key,
    botId,
    name,
    ...(input.description ? { description: String(input.description).trim().slice(0, MAX_TEXT) } : {}),
    ...(input.version ? { version: String(input.version).trim().slice(0, 64) } : {}),
    path: resolve(path),
    ...(input.notes ? { notes: String(input.notes).trim().slice(0, MAX_TEXT) } : {}),
    addedAt: Date.now(),
  };
  const file = readFile(dataDir);
  file.apps[key] = record;
  writeFile(dataDir, file);
  return { ok: true, record };
}

export function listDesktopApps(dataDir: string): DesktopAppRecord[] {
  return Object.values(readFile(dataDir).apps);
}

/** `botId`: a bot may only remove the record it added itself; pass null for the person's own request, which may
 * remove any record. */
export function forgetDesktopApp(dataDir: string, key: string, botId: string | null): boolean {
  const file = readFile(dataDir);
  const record = file.apps[key];
  if (!record) return false;
  if (botId !== null && record.botId !== botId) return false;
  delete file.apps[key];
  writeFile(dataDir, file);
  return true;
}
