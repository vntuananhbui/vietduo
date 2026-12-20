// A published app opened from its launcher on this computer (vietduo://site/<key>?window=1, by open-url on macOS or
// as an argument of a first or second launch elsewhere): held until the server knows that key, then opened in its
// own window. Mirrors app-launches.mjs for the site kind; kept separate so cleaning up one kind's launchers never
// touches the other's queue.
import { parseSiteLink } from "./site-link.mjs";

const RETRY_MS = 500;
const MAX_PENDING = 20;

/** `later(run, ms)`: a timer that keeps nothing alive. */
export function createSiteLaunches({ later = (run, ms) => setTimeout(run, ms).unref?.() } = {}) {
  const pending = [];
  let open = null;
  let waiting = false;

  function flush() {
    waiting = false;
    while (open && pending.length) {
      if (!open(pending[0])) {
        if (!waiting) { waiting = true; later(flush, RETRY_MS); }
        return;
      }
      pending.shift();
    }
  }

  /** True when `value` was a launcher's link: it is then this module's, and no chat link. */
  function take(value) {
    const link = parseSiteLink(value);
    if (!link?.window) return false;
    if (!pending.includes(link.key) && pending.length < MAX_PENDING) pending.push(link.key);
    flush();
    return true;
  }

  return {
    fromUrl: take,
    fromArgs(argv) {
      let taken = false;
      for (const value of Array.isArray(argv) ? argv : []) taken = take(value) || taken;
      return taken;
    },
    /** `opener(key)`: opens the site's window and says true, or false while it can't yet (tried again shortly). */
    attach(opener) {
      open = opener;
      flush();
    },
    pending: () => [...pending],
  };
}
