import { useEffect } from "react";
import { cn } from "@/lib/cn";

import { forgetDesktopApp, openDesktopApp, readDesktopApps, revealDesktopApp, useDesktopApps } from "@/lib/desktop-apps";
import { t } from "@/lib/i18n";
import { matchesQuery, usePagedList } from "@/lib/list-paging";
import { APP_GRID, AppsEmpty, LoadMoreButton, NoSearchMatches, SECTION_TITLE } from "./LocalAppsSection";
import { DesktopAppCard } from "../desktop-apps/DesktopAppCard";

/** Native apps a bot registered with register_desktop_app (a real .app/.exe, not a show_html page): the list stays
 * null outside the desktop app, where a bot could never register one. `query`: the page's shared search term,
 * matched against each app's name. `hideTitle`: see LocalAppsSection. `onOpenChat`: see AppsEmpty. */
export function DesktopAppsSection({ query = "", hideTitle = false, onOpenChat }: { query?: string; hideTitle?: boolean; onOpenChat?: () => void }) {
  const apps = useDesktopApps();
  useEffect(() => { void readDesktopApps(); }, []);
  const filtered = apps?.filter((app) => matchesQuery(app.name, query));
  const { visible, hasMore, showMore } = usePagedList(filtered ?? [], query);

  return (
    <section aria-labelledby="desktop-apps-title">
      <h2 id="desktop-apps-title" className={cn(SECTION_TITLE, hideTitle && "sr-only")}>{t("desktopApps.title")}</h2>
      {apps === null ? (
        <div aria-hidden="true" className="mt-3 h-24" />
      ) : apps.length === 0 ? (
        <AppsEmpty data="desktop-apps-empty" title={t("desktopApps.empty.title")} hint={t("desktopApps.empty.body")} onOpenChat={onOpenChat} />
      ) : filtered?.length === 0 ? (
        <NoSearchMatches query={query} />
      ) : (
        <>
          <ul aria-label={t("desktopApps.title")} className={`mt-3 ${APP_GRID}`}>
            {visible.map((app) => (
              <DesktopAppCard key={app.key} app={app} onOpen={async () => (await openDesktopApp(app.key)).ok}
                onReveal={() => void revealDesktopApp(app.key)} onForget={() => forgetDesktopApp(app.key)} />
            ))}
          </ul>
          {hasMore && <LoadMoreButton onClick={showMore} />}
        </>
      )}
    </section>
  );
}
