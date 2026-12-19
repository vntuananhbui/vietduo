import { useEffect } from "react";
import { cn } from "@/lib/cn";

import { forgetDesktopApp, openDesktopApp, readDesktopApps, revealDesktopApp, useDesktopApps } from "@/lib/desktop-apps";
import { t } from "@/lib/i18n";
import { APP_GRID, SECTION_TITLE } from "./LocalAppsSection";
import { DesktopAppCard } from "../desktop-apps/DesktopAppCard";

/** Native apps a bot registered with register_desktop_app (a real .app/.exe, not a show_html page): absent entirely
 * outside the desktop app, and while there are none yet, so it never widens the page with an empty section most
 * people will never fill. */
export function DesktopAppsSection() {
  const apps = useDesktopApps();
  useEffect(() => { void readDesktopApps(); }, []);
  if (!apps?.length) return null;

  return (
    <section aria-labelledby="desktop-apps-title">
      <h2 id="desktop-apps-title" className={cn(SECTION_TITLE, "mb-3")}>{t("desktopApps.title")}</h2>
      <ul aria-label={t("desktopApps.title")} className={APP_GRID}>
        {apps.map((app) => (
          <DesktopAppCard key={app.key} app={app} onOpen={async () => (await openDesktopApp(app.key)).ok}
            onReveal={() => void revealDesktopApp(app.key)} onForget={() => forgetDesktopApp(app.key)} />
        ))}
      </ul>
    </section>
  );
}
