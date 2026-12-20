// Installs a published app as a launcher of its own on this computer: a bundle in ~/Applications/VietDuo Apps on
// macOS, a Start menu shortcut in "VietDuo Apps" on Windows, a desktop entry in ~/.local/share/applications on
// Linux. Each one opens vietduo://site/<key>?window=1: the published app, at its real address, in a window of its
// own. Mirrors installer.mjs for the local-app kind, kept as its own file with its own manifest (installed-sites.json)
// so cleaning one kind's launchers (site-app-windows.mjs's resolver, and the cleanup call below) never touches the
// other's — the two kinds' id markers (site-launchers.mjs vs launchers.mjs) and bundle ids never collide either.
//
// Security invariants mirror installer.mjs: nothing is written outside the launcher folder, this app's own data
// folder and, on Linux, its icon folder; an existing file is replaced or removed only when it names the same site
// key inside it.
//
// No Desktop-copy support yet (installer.mjs's addToDesktop/removeFromDesktop): a smaller first slice.
import { firstFreeName, launcherName, nameKey, FOLDER_NAME } from "./names.mjs";
import { icoFromPng, letterTilePng, pngSize, MAC_ICONSET } from "./icons.mjs";
import {
  MAC_EXECUTABLE, MAC_ICON, siteDesktopEntry, siteDesktopEntryKey, siteMacInfoPlist, siteMacLauncherScript, siteMacPlistKey,
  siteWindowsShortcut, siteWindowsWindowDetails,
} from "./site-launchers.mjs";
import { validSiteKey } from "../site-link.mjs";

const MANIFEST = "installed-sites.json";

/**
 * Same option shape as createAppInstaller (installer.mjs), plus `readManifestSync()` returning the manifest file's
 * text, or null when it does not exist yet — read once at startup so a site's window can open (site-app-windows.mjs's
 * `resolve`) without waiting on any async read, even before the first `installedSites()` call.
 */
export function createSiteInstaller(options) {
  const { platform, path, home, userData, fs, run = null, shell = {}, resizePng = null, log = () => {}, readManifestSync = () => null } = options;
  const enabled = options.enabled !== false && ["darwin", "win32", "linux"].includes(platform) && Boolean(home && userData && path)
    && (platform !== "win32" || (Boolean(options.appData) && typeof shell.writeShortcutLink === "function"))
    && (platform === "darwin" || Boolean(options.executable));
  const stateDir = path.join(userData, "site-install");
  const manifestFile = path.join(stateDir, MANIFEST);
  const dataHome = options.dataHome || path.join(home ?? "", ".local", "share");
  const roots = {
    darwin: { launchers: path.join(home ?? "", "Applications", FOLDER_NAME) },
    win32: { launchers: path.join(options.appData ?? "", "Microsoft", "Windows", "Start Menu", "Programs", FOLDER_NAME) },
    linux: { launchers: path.join(dataHome, "applications"), icons: path.join(dataHome, "icons", "vietduo-site-apps") },
  }[platform] ?? {};

  const childOf = (dir, file) => {
    if (!dir) return false;
    const rel = path.relative(dir, file);
    return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel) && !rel.includes(path.sep);
  };
  const allowed = (file) => Object.values(roots).some((dir) => childOf(dir, file)) || childOf(path.join(stateDir, "icons"), file);

  const lstat = async (file) => { try { return await fs.lstat(file); } catch { return null; } };
  const readText = async (file) => { try { return String(await fs.readFile(file, "utf8")); } catch { return null; } };

  function parseManifest(text) {
    if (text === null) return { version: 1, apps: {} };
    try {
      const parsed = JSON.parse(text);
      if (parsed?.version === 1 && parsed.apps && typeof parsed.apps === "object") return parsed;
    } catch {}
    log("[site-install] the list of installed launchers was unreadable; starting it again");
    return { version: 1, apps: {} };
  }

  // The in-memory copy is the one source of truth for both reads and writes: seeded synchronously here so
  // site-app-windows.mjs's resolve(key) never waits on disk, kept current by every write below.
  let cache = parseManifest(readManifestSync());
  async function readManifest() { return cache; }
  async function writeManifest(manifest) {
    cache = manifest;
    await fs.mkdir(stateDir, { recursive: true });
    const temp = `${manifestFile}.${process.pid}.tmp`;
    await fs.writeFile(temp, JSON.stringify(manifest, null, 2));
    await fs.rename(temp, manifestFile);
  }

  async function ownedBy(key, file, kind) {
    const stat = await lstat(file);
    if (!stat || stat.isSymbolicLink()) return false;
    if (kind === "bundle") return stat.isDirectory() && siteMacPlistKey(await readText(path.join(file, "Contents", "Info.plist"))) === key;
    if (kind === "desktop-entry") return stat.isFile() && siteDesktopEntryKey(await readText(file)) === key;
    if (kind === "shortcut") {
      try { return stat.isFile() && String(shell.readShortcutLink?.(file)?.args ?? "").trim().endsWith(`/site/${key}?window=1`); } catch { return false; }
    }
    if (kind === "icon") return stat.isFile() && path.basename(file).includes(key);
    return false;
  }

  function chooseName(manifest, key, dir, base, ext, kind) {
    const others = new Set(Object.entries(manifest.apps).filter(([other]) => other !== key)
      .flatMap(([, entry]) => (entry.files ?? []).filter((f) => f.kind === kind && nameKey(path.dirname(f.path)) === nameKey(dir))
        .map((f) => nameKey(path.basename(f.path)))));
    return firstFreeName(base, async (candidate) => {
      const file = path.join(dir, `${candidate}${ext}`);
      if (others.has(nameKey(`${candidate}${ext}`))) return false;
      return !(await lstat(file)) || ownedBy(key, file, kind);
    });
  }

  async function removeOwned(key, file) {
    if (!allowed(file.path)) { log(`[site-install] left ${file.path}: outside the launcher folders`); return false; }
    if (!(await lstat(file.path))) return true;
    if (!(await ownedBy(key, file.path, file.kind))) { log(`[site-install] left ${file.path}: not a launcher this app wrote for ${key}`); return false; }
    if (file.kind === "bundle" && typeof shell.trashItem === "function") {
      try { await shell.trashItem(file.path); return true; } catch {}
    }
    await fs.rm(file.path, { recursive: file.kind === "bundle", force: true });
    return true;
  }

  function iconSource(key, name, iconPng, side) {
    if (pngSize(iconPng)) return Buffer.from(iconPng.buffer, iconPng.byteOffset, iconPng.byteLength);
    return letterTilePng({ id: key, name, size: side });
  }

  async function squareIcon(png, side) {
    if (!resizePng) return png;
    try { const out = await resizePng(png, side); return pngSize(out) ? Buffer.from(out) : png; } catch { return png; }
  }

  async function macIcon(key, png, out) {
    if (!run) return false;
    const work = path.join(stateDir, "work", key);
    const iconset = path.join(work, "icon.iconset");
    try {
      await fs.rm(work, { recursive: true, force: true });
      await fs.mkdir(iconset, { recursive: true });
      const source = path.join(work, "source.png");
      await fs.writeFile(source, png);
      for (const { file, px } of MAC_ICONSET) {
        const result = await run("/usr/bin/sips", ["-z", String(px), String(px), source, "--out", path.join(iconset, file)]);
        if (result?.code !== 0) return false;
      }
      const result = await run("/usr/bin/iconutil", ["-c", "icns", "-o", out, iconset]);
      return result?.code === 0 && Boolean(await lstat(out));
    } catch (error) {
      log(`[site-install] no icon for ${key}: ${error?.message ?? error}`);
      return false;
    } finally {
      await fs.rm(path.dirname(work), { recursive: true, force: true }).catch(() => {});
    }
  }

  async function placeMacBundle(key, dir, chosen, writeIcon) {
    const bundle = path.join(dir, `${chosen}.app`);
    const staging = path.join(dir, `.vietduo-site-${key}.staging`);
    await fs.rm(staging, { recursive: true, force: true });
    try {
      await fs.mkdir(staging);
      await fs.mkdir(path.join(staging, "Contents", "MacOS"), { recursive: true });
      await fs.mkdir(path.join(staging, "Contents", "Resources"), { recursive: true });
      const icon = await writeIcon(path.join(staging, "Contents", "Resources", `${MAC_ICON}.icns`));
      await fs.writeFile(path.join(staging, "Contents", "Info.plist"), siteMacInfoPlist({ key, name: chosen, hostBundleId: options.hostBundleId, icon }));
      await fs.writeFile(path.join(staging, "Contents", "PkgInfo"), "APPL????");
      await fs.writeFile(path.join(staging, "Contents", "MacOS", MAC_EXECUTABLE), siteMacLauncherScript({ key, hostBundleId: options.hostBundleId }), { mode: 0o755 });
      await fs.chmod?.(path.join(staging, "Contents", "MacOS", MAC_EXECUTABLE), 0o755);
      if (await lstat(bundle)) {
        if (!(await ownedBy(key, bundle, "bundle"))) { await fs.rm(staging, { recursive: true, force: true }); return null; }
        await fs.rm(bundle, { recursive: true, force: true });
      }
      await fs.rename(staging, bundle);
      return bundle;
    } catch (error) {
      await fs.rm(staging, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  }

  async function installMac(manifest, { key, name, iconPng }) {
    const dir = roots.launchers;
    await fs.mkdir(dir, { recursive: true });
    const chosen = await chooseName(manifest, key, dir, name, ".app", "bundle");
    if (!chosen) return { error: "taken" };
    const bundle = await placeMacBundle(key, dir, chosen, (out) => macIcon(key, iconSource(key, name, iconPng, 1024), out));
    if (!bundle) return { error: "taken" };
    return { name: chosen, files: [{ path: bundle, kind: "bundle" }] };
  }

  async function installWindows(manifest, { key, name, iconPng }) {
    const iconDir = path.join(stateDir, "icons");
    await fs.mkdir(iconDir, { recursive: true });
    const iconPath = path.join(iconDir, `${key}.ico`);
    let icon = null;
    try {
      await fs.writeFile(iconPath, icoFromPng(await squareIcon(iconSource(key, name, iconPng, 256), 256)));
      icon = { path: iconPath, kind: "icon" };
    } catch (error) { log(`[site-install] no icon for ${key}: ${error?.message ?? error}`); }
    await fs.mkdir(roots.launchers, { recursive: true });
    const chosen = await chooseName(manifest, key, roots.launchers, name, ".lnk", "shortcut");
    if (!chosen) return { error: "taken" };
    const file = path.join(roots.launchers, `${chosen}.lnk`);
    const exists = Boolean(await lstat(file));
    if (!shell.writeShortcutLink(file, exists ? "replace" : "create", siteWindowsShortcut({ key, name: chosen, executable: options.executable, iconPath: icon?.path }))) {
      throw new Error(`Windows did not write ${file}`);
    }
    return { name: chosen, files: [{ path: file, kind: "shortcut" }, ...(icon ? [icon] : [])] };
  }

  async function installLinux(manifest, { key, name, iconPng }) {
    await fs.mkdir(roots.launchers, { recursive: true });
    const file = path.join(roots.launchers, `vietduo-site-${key}.desktop`);
    if ((await lstat(file)) && !(await ownedBy(key, file, "desktop-entry"))) return { error: "taken" };
    let icon = null;
    try {
      await fs.mkdir(roots.icons, { recursive: true });
      const iconPath = path.join(roots.icons, `vietduo-site-${key}.png`);
      await fs.writeFile(iconPath, await squareIcon(iconSource(key, name, iconPng, 256), 256));
      icon = { path: iconPath, kind: "icon" };
    } catch (error) { log(`[site-install] no icon for ${key}: ${error?.message ?? error}`); }
    await fs.writeFile(file, siteDesktopEntry({ key, name, executable: options.executable, iconPath: icon?.path }), { mode: 0o644 });
    return { name, files: [{ path: file, kind: "desktop-entry" }, ...(icon ? [icon] : [])] };
  }

  let queue = Promise.resolve();
  const serial = (task) => {
    const next = queue.then(task);
    queue = next.catch(() => {});
    return next;
  };

  const launcherOf = (entry) => entry?.files?.find((f) => f.kind !== "icon") ?? null;
  const ownedFile = async (key, file) => Boolean(file && (await ownedBy(key, file.path, file.kind)));
  const view = (key, entry) => ({ key, id: entry.id, name: entry.name, path: launcherOf(entry)?.path ?? null, url: entry.url });

  async function present(manifest) {
    const out = [];
    for (const [key, entry] of Object.entries(manifest.apps)) {
      if (await ownedFile(key, launcherOf(entry))) out.push(view(key, entry));
    }
    return out;
  }

  async function uninstallLocked(manifest, key) {
    const entry = manifest.apps[key];
    if (!entry) return { ok: true, removed: false };
    const left = [];
    for (const file of entry.files ?? []) if (!(await removeOwned(key, file).catch(() => false))) left.push(file.path);
    delete manifest.apps[key];
    await writeManifest(manifest);
    return { ok: true, removed: true, ...(left.length ? { left } : {}) };
  }

  return {
    available: () => enabled,

    /** `{ key, id, name, url, iconPng? }` → `{ ok: true, site: { key, id, name, path, url } }` or `{ ok: false, reason }`
     * with "unavailable", "invalid-key", "invalid-url" or "failed". Installing again under the same key replaces the
     * launcher. `url` and `id` are the ones the window and `installedSites()` trust later: the caller must already
     * have checked them against the server (see the IPC layer — this module writes whatever it is given). */
    installSite: (input) => serial(async () => {
      if (!enabled) return { ok: false, reason: "unavailable" };
      const key = input?.key;
      if (!validSiteKey(key)) return { ok: false, reason: "invalid-key" };
      let url;
      try { url = new URL(String(input?.url)); } catch { return { ok: false, reason: "invalid-url" }; }
      if (url.protocol !== "https:") return { ok: false, reason: "invalid-url" };
      const name = launcherName(input?.name);
      const iconPng = input?.iconPng instanceof Uint8Array ? input.iconPng : null;
      const manifest = await readManifest();
      const previous = manifest.apps[key];
      let written;
      try {
        const request = { key, name, iconPng };
        written = platform === "darwin" ? await installMac(manifest, request)
          : platform === "win32" ? await installWindows(manifest, request) : await installLinux(manifest, request);
      } catch (error) {
        log(`[site-install] could not install ${key}: ${error?.message ?? error}`);
        return { ok: false, reason: "failed" };
      }
      if (written.error) return { ok: false, reason: written.error };
      const kept = new Set(written.files.map((f) => nameKey(f.path)));
      for (const file of previous?.files ?? []) if (!kept.has(nameKey(file.path))) await removeOwned(key, file).catch(() => false);
      manifest.apps[key] = { id: String(input?.id ?? ""), name: written.name, url: url.href, files: written.files, ...(options.executable ? { target: options.executable } : {}) };
      await writeManifest(manifest);
      return { ok: true, site: view(key, manifest.apps[key]) };
    }),

    uninstallSite: (key) => serial(async () => {
      if (!validSiteKey(key)) return { ok: false, reason: "invalid-key" };
      return uninstallLocked(await readManifest(), key);
    }),

    installedSites: () => serial(async () => (enabled ? present(await readManifest()) : [])),

    windowDetails: (key) => serial(async () => {
      if (!enabled || platform !== "win32" || !validSiteKey(key)) return null;
      const entry = (await readManifest()).apps[key];
      if (!entry) return null;
      const iconPath = entry.files?.find((f) => f.kind === "icon")?.path;
      return siteWindowsWindowDetails({ key, name: entry.name, executable: options.executable, ...(iconPath ? { iconPath } : {}) });
    }),

    isInstalled: (key) => serial(async () => {
      if (!enabled || !validSiteKey(key)) return false;
      return ownedFile(key, launcherOf((await readManifest()).apps[key]));
    }),

    /** Synchronous, for site-app-windows.mjs's resolve: the cache this module already keeps current, never a read. */
    resolve: (key) => {
      const entry = cache.apps[key];
      return entry ? { url: entry.url, title: entry.name } : null;
    },

    /** Removes the launchers of sites that are no longer installed server-side (`keys`: every published app's site
     * key the server still knows, an array; anything else removes nothing). Mirrors installer.mjs's cleanup, against
     * this module's own manifest only — a local app's launcher is never in scope here. */
    cleanup: (keys) => serial(async () => {
      if (!Array.isArray(keys)) return [];
      const keep = new Set(keys);
      const manifest = await readManifest();
      const removed = [];
      for (const key of Object.keys(manifest.apps)) {
        if (keep.has(key)) continue;
        await uninstallLocked(manifest, key);
        removed.push(key);
      }
      await fs.rm(path.join(stateDir, "work"), { recursive: true, force: true }).catch(() => {});
      if (platform === "darwin" && roots.launchers) {
        const names = await fs.readdir(roots.launchers).catch(() => []);
        for (const name of names) {
          if (/^\.vietduo-site-[a-f0-9]{16}\.staging$/.test(name)) await fs.rm(path.join(roots.launchers, name), { recursive: true, force: true }).catch(() => {});
        }
      }
      return removed;
    }),

    refreshTargets: () => serial(async () => {
      if (!enabled || platform === "darwin") return [];
      const manifest = await readManifest();
      const refreshed = [];
      for (const [key, entry] of Object.entries(manifest.apps)) {
        if (entry.target === options.executable) continue;
        const icon = entry.files.find((f) => f.kind === "icon")?.path;
        for (const file of entry.files) {
          if (file.kind === "icon" || !allowed(file.path) || !(await ownedBy(key, file.path, file.kind))) continue;
          if (file.kind === "desktop-entry") {
            await fs.writeFile(file.path, siteDesktopEntry({ key, name: entry.name, executable: options.executable, iconPath: icon }), { mode: 0o644 });
          } else shell.writeShortcutLink(file.path, "replace", siteWindowsShortcut({ key, name: entry.name, executable: options.executable, iconPath: icon }));
        }
        entry.target = options.executable;
        refreshed.push(key);
      }
      if (refreshed.length) await writeManifest(manifest);
      return refreshed;
    }),
  };
}
