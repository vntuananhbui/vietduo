// Native apps a bot registered for this computer (register_desktop_app): the Desktop Apps page's own data. Null
// outside the desktop app, since window.ogb.desktopApps is absent there.
import { useSyncExternalStore } from "react";

export interface DesktopAppView {
  key: string;
  botId: string;
  name: string;
  description?: string;
  version?: string;
  path: string;
  notes?: string;
  addedAt: number;
  missing: boolean;
}

let state: DesktopAppView[] | null = null;
const listeners = new Set<() => void>();

const bridge = () => (typeof window === "undefined" ? undefined : window.ogb?.desktopApps);

function changed(next: DesktopAppView[] | null): void {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** null outside the desktop app, and until the first read. */
export function useDesktopApps(): DesktopAppView[] | null {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export async function readDesktopApps(): Promise<void> {
  const apps = bridge();
  if (!apps) return;
  try {
    changed(await apps.list());
  } catch {
    changed([]);
  }
}

export async function openDesktopApp(key: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const apps = bridge();
  if (!apps) return { ok: false, reason: "unavailable" };
  return apps.open(key);
}

const icons = new Map<string, Promise<string | null>>();
const KEPT_ICONS = 40;

/** The file's own OS icon, cached per key for the life of the page (a record's path never changes once registered).
 * A read that comes back with no icon is never kept: the file could be missing only for the moment (reinstalling,
 * syncing), so the next mount — a tab switch, say — tries again instead of showing a letter tile forever. */
export function readDesktopAppIcon(key: string): Promise<string | null> {
  const cached = icons.get(key);
  if (cached) return cached;
  const apps = bridge();
  const icon = apps ? apps.icon(key).catch(() => null) : Promise.resolve(null);
  void icon.then((found) => { if (found === null) icons.delete(key); });
  icons.set(key, icon);
  while (icons.size > KEPT_ICONS) icons.delete(icons.keys().next().value!);
  return icon;
}

export async function revealDesktopApp(key: string): Promise<void> {
  await bridge()?.reveal(key);
}

export async function forgetDesktopApp(key: string): Promise<void> {
  const apps = bridge();
  if (!apps) return;
  await apps.forget(key);
  changed((state ?? []).filter((app) => app.key !== key));
}

/** Test seam. */
export function resetDesktopApps(next: DesktopAppView[] | null = null): void {
  changed(next);
}
