// A published app, installed as a launcher, opened in a window of its own: the real address it was published at,
// never VietDuo's own page. Unlike local-app-windows.mjs, this window gets no preload and no `window.ogb` bridge at
// all — the top document here is content VietDuo does not own, so it is sandboxed like any other outside site, not
// trusted like the app's own pages.
import fs from "node:fs";
import path from "node:path";

import { siteKey, validSiteKey } from "./site-link.mjs";

export const SITE_WINDOW_SIZE = { width: 1100, height: 760 };
export const SITE_WINDOW_MIN = { width: 420, height: 360 };
const SIZES_KEPT = 100;

const siteWindowSet = new WeakSet();

/** True for a site's own window: it is never the window a link, the Dock or a quit check means. */
export function isSiteWindow(win) {
  return Boolean(win) && siteWindowSet.has(win);
}

/** `null` for anything but a plain, public `https:` address: the one kind of site this installs. */
export function siteWindowUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return null; }
  return parsed.protocol === "https:" ? parsed.href : null;
}

/** The size a site's window opens at: the one it last had, within the largest screen, else the default. */
export function siteWindowSize(saved, workAreas = []) {
  const widest = workAreas.length ? Math.max(SITE_WINDOW_MIN.width, ...workAreas.map((area) => area.width)) : Infinity;
  const tallest = workAreas.length ? Math.max(SITE_WINDOW_MIN.height, ...workAreas.map((area) => area.height)) : Infinity;
  const fits = (value, min, max) => Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value))) : null;
  const width = fits(saved?.width, SITE_WINDOW_MIN.width, widest), height = fits(saved?.height, SITE_WINDOW_MIN.height, tallest);
  return width !== null && height !== null ? { width, height } : { width: Math.min(SITE_WINDOW_SIZE.width, widest), height: Math.min(SITE_WINDOW_SIZE.height, tallest) };
}

/** Each site's last window size by its key, newest last, at most SIZES_KEPT. Mirrors createAppWindowSizes
 * (local-app-windows.mjs) but keeps its own file, so local-app and site-app sizes never share one key space. */
export function createSiteWindowSizes({ file, log = () => {} }) {
  const read = () => {
    try {
      const parsed = JSON.parse(fs.readFileSync(file(), "utf8"));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };
  return {
    get: (key) => read()[key] ?? null,
    set(key, size) {
      if (!validSiteKey(key)) return;
      const sizes = read();
      delete sizes[key];
      sizes[key] = { width: Math.round(size.width), height: Math.round(size.height) };
      const kept = Object.fromEntries(Object.entries(sizes).slice(-SIZES_KEPT));
      const target = file(), temporary = `${target}.${process.pid}.tmp`;
      try {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(temporary, JSON.stringify(kept), { mode: 0o600 });
        fs.renameSync(temporary, target);
      } catch (error) {
        try { fs.rmSync(temporary, { force: true }); } catch {}
        log(`site window size save failed: ${error?.message ?? error}`);
      }
    },
  };
}

function originOf(url) {
  try { return new URL(url).origin; } catch { return null; }
}

/** The small, local error page a failed load shows: "Retry" renavigates to the real address (the window's own
 * same-origin guard lets it through); "Open in a browser" is a plain link, so it goes through the window-open
 * handler below and always leaves for the system browser, load or no load. Neither needs any bridge back to main.
 * English, like every other string the main process writes itself (electron/error-pages.mjs, buildErrorPage): this
 * runs before any renderer locale is known, and nothing here plumbs a translation catalog into the main process. */
function errorPageHtml({ url, title }) {
  const esc = (value) => String(value).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font:14px -apple-system,sans-serif;color:#1a1a1a;background:#fff;display:flex;min-height:100vh;align-items:center;
justify-content:center;margin:0}main{max-width:360px;text-align:center;padding:24px}h1{font-size:15px;margin:0 0 8px}
p{color:#666;margin:0 0 20px;line-height:1.5}a{display:inline-block;margin:0 6px;padding:8px 14px;border-radius:8px;
text-decoration:none;color:#fff;background:#1a1a1a}a.ghost{color:#1a1a1a;background:#f0f0f0}</style></head>
<body><main><h1>${esc(title)} couldn't be opened</h1><p>This may be a lost connection, or the site may be offline.</p>
<a href="${esc(url)}">Retry</a><a class="ghost" href="${esc(url)}" target="_blank" rel="noopener">Open in a browser</a>
</main></body></html>`;
}

/**
 * `guard(channel, handler)`: who may open one (this computer's page); `senderOrigin(event)`: the server the asking
 * page shows; `webPreferences()`: fixed, no preload, sandboxed — see the module comment; `openExternal(url)`: the
 * person's browser; `resolve(key)`: `{ url, title, icon? } | null`, read synchronously from the saved launcher list
 * (never a network call), so opening an already-installed site never waits on the server being up; `resolveUnlisted(id)`:
 * async, a fresh check against the server's own published-apps list for a site not (yet) installed — the page's
 * "open in its own window" offers this before the person ever installs anything; `launches` (site-launches.mjs): the
 * sites opened from their launchers, opened once `ready()`, always through `resolve` alone, never this fallback;
 * `windowDetails(key)`: on Windows, the installed launcher's taskbar details, or null.
 */
export function installSiteAppWindows({
  ipcMain, guard, BrowserWindow, senderOrigin, webPreferences, openExternal, sizes, workAreas = () => [], background = () => undefined, log = () => {},
  launches, ready = () => true, resolve, resolveUnlisted = async () => null, windowDetails = async () => null,
}) {
  const open = new Map();

  function focusIfOpen(key) {
    const existing = open.get(key);
    if (!existing || existing.isDestroyed()) return false;
    if (existing.isMinimized()) existing.restore();
    existing.show();
    existing.focus();
    return true;
  }

  function createWindow(key, entry) {
    const url = entry ? siteWindowUrl(entry.url) : null;
    if (!url) return false;
    // The address actually landed on, not just the one first asked for: a redirect taken while the page has never
    // yet finished loading (apex to www, a host's own http-to-https or locale redirect) updates this instead of
    // being refused, so the window isn't left blank over something the site itself always does on a cold request.
    let origin = originOf(url);
    let settled = false;
    const title = typeof entry.title === "string" && entry.title ? entry.title : origin;

    const win = new BrowserWindow({
      ...siteWindowSize(sizes.get(key), workAreas()),
      minWidth: SITE_WINDOW_MIN.width,
      minHeight: SITE_WINDOW_MIN.height,
      show: false,
      ...(entry.icon ? { icon: entry.icon } : {}),
      backgroundColor: background(),
      autoHideMenuBar: true,
      webPreferences: webPreferences(key),
    });
    siteWindowSet.add(win);
    open.set(key, win);
    const remember = () => {
      if (!win.isDestroyed() && !win.isMaximized() && !win.isFullScreen()) sizes.set(key, win.getNormalBounds?.() ?? win.getBounds());
    };
    win.on("resize", remember);
    win.on("close", remember);
    win.once("closed", () => { if (open.get(key) === win) open.delete(key); });
    win.once("ready-to-show", () => { if (!win.isDestroyed()) { win.show(); win.focus(); } });
    win.webContents.once("did-finish-load", () => { settled = true; });
    void Promise.resolve().then(() => windowDetails(key)).then((details) => {
      if (details && !win.isDestroyed()) win.setAppDetails?.(details);
    }).catch(() => {});

    // Any new window or tab the site asks for leaves for the system browser: this window never grows a second one.
    win.webContents.setWindowOpenHandler(({ url: target }) => {
      if (/^https?:\/\//i.test(target)) void Promise.resolve(openExternal(target)).catch(() => {});
      return { action: "deny" };
    });
    // Staying on the site's own origin is the one thing this window does by itself; anything else goes to the
    // person's browser instead of turning this "app" into a general-purpose one.
    const guardNavigation = (event, target) => {
      const targetOrigin = originOf(target);
      if (targetOrigin === origin) return;
      if (!settled) { origin = targetOrigin; return; }
      event.preventDefault();
      if (/^https?:\/\//i.test(target)) void Promise.resolve(openExternal(target)).catch(() => {});
      else log(`site window ${key}: blocked navigation to an invalid address`);
    };
    win.webContents.on("will-navigate", guardNavigation);
    win.webContents.on("will-redirect", guardNavigation);
    win.webContents.on("did-fail-load", (_event, code, _desc, _url, isMainFrame) => {
      if (isMainFrame && code !== -3 /* ERR_ABORTED: another navigation pre-empted this one */) {
        void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(errorPageHtml({ url, title }))}`).catch(() => {});
      }
    });
    void win.loadURL(url).catch((error) => log(`site window ${key} failed to load: ${error?.message ?? error}`));
    return true;
  }

  /** The launches queue's own opener: installed sites only, resolved synchronously, never the network fallback. */
  function openWindow(key) {
    if (!validSiteKey(key)) return false;
    if (focusIfOpen(key)) return true;
    return createWindow(key, resolve(key));
  }

  // The page names a published app by its own id, the only thing it knows; the key the launcher and resolve() use
  // is always derived from it here, never sent across the bridge. Installed or not, this is the one channel the
  // page's own "open in its own window" uses, so it tries resolveUnlisted when the site has no launcher yet.
  ipcMain.handle("site-apps:open-window", guard("site-apps:open-window", async (event, id) => {
    if (!senderOrigin(event) || typeof id !== "string") return false;
    const key = siteKey(id);
    if (focusIfOpen(key)) return true;
    const entry = resolve(key) ?? await resolveUnlisted(id).catch(() => null);
    return createWindow(key, entry);
  }));

  launches?.attach((key) => ready() && openWindow(key));

  return { openWindow, windows: () => [...open.values()].filter((win) => !win.isDestroyed()) };
}
