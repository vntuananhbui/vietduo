// Published apps installed as launchers on this computer (the desktop app's own page only): which are, Install and
// Uninstall, and keeping the launchers in step with what the server still publishes. Mirrors local-app-install.ts
// for the site kind; kept separate so the two kinds' installed-state and cleanup never collide.
import { useSyncExternalStore } from "react";

export type SiteInstallState = { available: boolean; ids: ReadonlySet<string> } | null;

let state: SiteInstallState = null;
const listeners = new Set<() => void>();

const bridge = () => (typeof window === "undefined" ? undefined : window.ogb?.siteInstall);

function changed(next: SiteInstallState): void {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** null outside the desktop app, and until the first read. */
export function useSiteInstall(): SiteInstallState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export async function readSitesInstalled(): Promise<void> {
  const install = bridge();
  if (!install) return;
  try {
    const { available, sites } = await install.list();
    changed({ available: available === true, ids: new Set(sites.map((site) => site.id)) });
  } catch {
    changed({ available: false, ids: new Set() });
  }
}

/** After the whole list of published apps was read: launchers of apps no longer published are removed. */
export async function tidySitesInstalled(ids: readonly string[]): Promise<void> {
  const install = bridge();
  if (!install) return;
  await install.cleanup?.([...ids]).catch(() => undefined);
  await readSitesInstalled();
}

/** Rejects when the launcher could not be written. The url and title it gets are always this computer's own fresh
 * read of the published apps list, never anything this call sends; no icon is sent, so the installer draws a
 * letter tile of its own. */
export async function installSiteApp(app: { id: string }): Promise<void> {
  const install = bridge();
  if (!install) throw new Error("unavailable");
  const answer = await install.install({ id: app.id });
  if (!answer.ok) throw new Error(answer.reason);
  changed({ available: true, ids: new Set([...(state?.ids ?? []), app.id]) });
}

export async function uninstallSiteApp(id: string): Promise<void> {
  const install = bridge();
  if (!install) return;
  const answer = await install.uninstall(id);
  if (!answer.ok) throw new Error(answer.reason);
  changed({ available: state?.available ?? true, ids: new Set([...(state?.ids ?? [])].filter((one) => one !== id)) });
}

/** Opens a published app in a window of its own, installed or not; false outside the desktop app or for an app the
 * server does not have. */
export async function openSiteWindow(id: string): Promise<boolean> {
  const apps = typeof window === "undefined" ? undefined : window.ogb?.siteApps;
  if (!apps) return false;
  return apps.openWindow(id).catch(() => false);
}

export const isSiteInstalled = (id: string) => Boolean(state?.ids.has(id));

/** The app is gone for good: so is its launcher. */
export async function afterSiteRemoved(id: string): Promise<void> {
  if (isSiteInstalled(id)) await uninstallSiteApp(id).catch(() => undefined);
}

/** Test seam. */
export function resetSiteInstall(next: SiteInstallState = null): void {
  changed(next);
}
