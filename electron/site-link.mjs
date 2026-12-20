// vietduo://site/<key>: the one parser of a published app's install link, for main (open-url, argv), the launchers it
// writes and the installer. A launcher's link adds `?window=1`: it opens the site in a window of its own.
//
// A published app's own id (shared/published-apps.ts) is not ours to constrain — it can come from Netlify, the
// included-hosting resolver or a page's own id, in whatever shape and length those give it. `key` is the one thing a
// shell script, a desktop entry's Exec line, a shortcut argument and a bundle id ever see, so it is always this
// fixed, independent shape, never the id itself.
import { createHash } from "node:crypto";

export const SITE_LINK_PREFIX = "vietduo://site/";
export const SITE_KEY = /^[a-f0-9]{16}$/;
const MAX_LINK = 256;

export const validSiteKey = (key) => typeof key === "string" && SITE_KEY.test(key);

export const siteKey = (id) => createHash("sha256").update(`vietduo-site-app\n${String(id)}`).digest("hex").slice(0, 16);

/** The link the page and the app use. */
export function siteLink(key) {
  if (!validSiteKey(key)) throw new Error("invalid site key");
  return `${SITE_LINK_PREFIX}${key}`;
}

/** The link a launcher on this computer opens. */
export function siteLauncherLink(key) {
  return `${siteLink(key)}?window=1`;
}

/** `{ key, window }` for vietduo://site/<key>, a trailing slash allowed, `?window=1` the only query; null otherwise. */
export function parseSiteLink(value) {
  if (typeof value !== "string" || value.length > MAX_LINK) return null;
  const link = value.trim();
  if (link.slice(0, SITE_LINK_PREFIX.length).toLowerCase() !== SITE_LINK_PREFIX) return null;
  const match = /^([^/?#]+)\/?(\?window=1)?$/.exec(link.slice(SITE_LINK_PREFIX.length));
  return match && validSiteKey(match[1]) ? { key: match[1], window: Boolean(match[2]) } : null;
}

/** The first installed site's link among a launch's arguments. */
export function siteLinkFromCommandLine(argv) {
  for (const value of Array.isArray(argv) ? argv : []) {
    const parsed = parseSiteLink(value);
    if (parsed) return parsed;
  }
  return null;
}
