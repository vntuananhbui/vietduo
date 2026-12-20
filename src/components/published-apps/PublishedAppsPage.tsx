import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

import type { PublishedApp, PublishedAppDeleteRefusal, PublishedAppsList } from "../../../shared/published-apps";
import { openExternalLink } from "@/lib/app-links";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import { cn } from "@/lib/cn";
import { matchesQuery, usePagedList } from "@/lib/list-paging";
import { showAppBesideChat } from "@/lib/page-open";
import { rememberPublishedApps } from "@/lib/published-apps";
import { moveTab } from "@/lib/tab-list-keys";
import { api, ApiError } from "@/state/api";
import type { AppState } from "@/state/store";
import { TOOL_PAGE_TITLE, ToolPage, ToolPageHeader } from "../ToolPageShell";
import { PublishedAppCard, type DeleteProblem } from "./PublishedAppCard";
import { APP_GRID, AppsEmpty, chatOfApp, LoadMoreButton, LocalAppsSection, NoSearchMatches, openAppWindow } from "./LocalAppsSection";
import { LocalAppView } from "./LocalAppView";
import { openLocalApp, useLocalApps, useOpenLocalApp } from "@/lib/local-apps";
import { useDesktopApps } from "@/lib/desktop-apps";
import { installSiteApp, isSiteInstalled, openSiteWindow, readSitesInstalled, tidySitesInstalled, uninstallSiteApp, useSiteInstall } from "@/lib/site-app-install";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { DesktopAppsSection } from "./DesktopAppsSection";

type AppsTab = "local" | "desktop" | "published";
const APPS_TABS: readonly AppsTab[] = ["local", "desktop", "published"];

const DELETE_PROBLEMS: Record<PublishedAppDeleteRefusal, LocaleKey> = {
  gone: "publishedApps.delete.failed", failed: "publishedApps.delete.failed", forbidden: "publishedApps.delete.forbidden",
  no_token: "publishedApps.delete.noToken", token_refused: "publishedApps.delete.tokenRefused",
};

/** Where the bot's chat about this app opens: the conversation it was published in when the bot still has it, else
 * the bot's chat, else the room that conversation belongs to. Null when the bot and the room are gone. */
export function chatFor(app: PublishedApp, state: Pick<AppState, "bots" | "groups">): { type: "switchTask"; botId: string; threadId: string } | { type: "select"; id: string } | null {
  const bot = state.bots.find((candidate) => candidate.id === app.bot.id);
  const holds = (owner: { threadId: string; tasks?: ReadonlyArray<{ threadId: string }> }) => owner.threadId === app.threadId || (owner.tasks ?? []).some((task) => task.threadId === app.threadId);
  if (bot && app.threadId && holds(bot)) return { type: "switchTask", botId: bot.id, threadId: app.threadId };
  const room = app.threadId ? state.groups.find(holds) : undefined;
  return room ? { type: "select", id: room.id } : bot ? { type: "select", id: bot.id } : null;
}

/** The person's apps: the ones saved here, then everything their bots put online; or one saved app, open. */
export function PublishedAppsPage() {
  const open = useOpenLocalApp();
  return open ? <OpenApp id={open} /> : <AppsList />;
}

function OpenApp({ id: open }: { id: string }) {
  const bots = useStoreSelector((state) => state.bots);
  const dispatch = useStoreDispatch();
  return (
    <LocalAppView key={open} id={open} botOf={(id) => bots.find((bot) => bot.id === id)} onBack={() => openLocalApp(null)}
      onGoToChat={(app) => { const action = chatOfApp(app, { bots }); return action ? () => { openLocalApp(null); dispatch(action); } : undefined; }}
      onOpenWindow={openAppWindow(open)} />
  );
}

function AppsList() {
  const state = useStoreSelector((s) => ({ bots: s.bots, groups: s.groups, cloudHome: s.config?.cloudHome === true }), sameFields);
  const dispatch = useStoreDispatch();
  const [tab, setTab] = useState<AppsTab>("local");
  const [apps, setApps] = useState<PublishedApp[] | null>(null);
  const [included, setIncluded] = useState<PublishedAppsList["included"]>();
  const [failed, setFailed] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  const loading = useRef<AbortController | null>(null);
  const siteInstall = useSiteInstall();
  const [query, setQuery] = useState("");
  const filteredApps = apps?.filter((app) => matchesQuery(app.title, query));
  const { visible, hasMore, showMore } = usePagedList(filteredApps ?? [], query);
  const openChatTab = () => dispatch({ type: "showChat" });
  const TAB_LABEL: Record<AppsTab, string> = {
    local: t(state.cloudHome ? "localApps.section.cloud" : "localApps.section.computer"),
    desktop: t("desktopApps.title"),
    published: t("publishedApps.section.published"),
  };
  // A quiet count beside each tab's name, so a person whose apps live in a single tab isn't greeted by an empty
  // one on first open. Hidden while a count is still unknown (null) or zero, same as the tab's own empty state.
  const localCount = useLocalApps().apps?.length ?? null;
  const desktopCount = useDesktopApps()?.length ?? null;
  const TAB_COUNT: Record<AppsTab, number | null> = { local: localCount, desktop: desktopCount, published: apps?.length ?? null };

  const load = useCallback(async () => {
    loading.current?.abort();
    const controller = new AbortController();
    loading.current = controller;
    try {
      const list = await api<PublishedAppsList>("/api/published-apps", { signal: controller.signal });
      if (controller.signal.aborted) return;
      rememberPublishedApps(list.apps);
      setApps(list.apps);
      setIncluded(list.included);
      setFailed(false);
      void tidySitesInstalled(list.apps.map((app) => app.id));
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    }
  }, []);
  useEffect(() => { void load(); return () => loading.current?.abort(); }, [load]);
  useEffect(() => { void readSitesInstalled(); }, []);
  useEffect(() => { back.current?.focus({ preventScroll: true }); }, []);

  const openUrl = (url: string) => void openExternalLink(url).catch(() => undefined);
  const openChat = (app: PublishedApp): boolean => {
    const action = chatFor(app, state);
    if (action) dispatch(action);
    return action !== null;
  };
  const preview = (app: PublishedApp) => {
    if (!openChat(app)) dispatch({ type: "showChat" });
    showAppBesideChat(dispatch, { url: app.url, title: app.title, ...(app.access === "netlify-team" ? { loginOnly: true } : {}) });
  };
  const remove = async (app: PublishedApp): Promise<DeleteProblem | null> => {
    try {
      await api("/api/published-apps/delete", { method: "POST", body: JSON.stringify({ id: app.id }) });
    } catch (error) {
      const body = error instanceof ApiError ? error.body : undefined;
      const code = typeof body?.code === "string" && Object.hasOwn(DELETE_PROBLEMS, body.code) ? body.code as PublishedAppDeleteRefusal : "failed";
      if (code !== "gone") return { text: t(DELETE_PROBLEMS[code]), ...(typeof body?.manageUrl === "string" && body.manageUrl === app.manageUrl ? { manageUrl: app.manageUrl } : {}) };
    }
    setApps((current) => current?.filter((one) => one.id !== app.id) ?? current);
    void load();
    return null;
  };
  // Only a shareable, live app gets a launcher: an owner-only or team-login page, or one taken down or not yet
  // live, would otherwise install a shortcut that opens straight into a sign-in page or nothing at all.
  const installEligible = (app: PublishedApp) => !app.status && (app.access === "public" || app.access === "link");
  const toggleInstall = (app: PublishedApp) => {
    if (isSiteInstalled(app.id)) void uninstallSiteApp(app.id).catch(() => undefined);
    else void installSiteApp(app).catch(() => undefined);
  };

  return (
    <ToolPage label={t("publishedApps.title")}>
      <ToolPageHeader backLabel={t("automations.back")} onBack={() => dispatch({ type: "showChat" })} backRef={back}>
        <h1 className={TOOL_PAGE_TITLE}>{t("publishedApps.title")}</h1>
      </ToolPageHeader>
      <div className="min-h-0 flex-1 overflow-y-auto" data-published-apps={apps ? apps.length : "loading"}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
          <div role="tablist" onKeyDown={moveTab} aria-label={t("publishedApps.title")} className="flex min-w-0 gap-0.5 self-start rounded-full bg-ink/[0.05] p-[3px]">
            {APPS_TABS.map((id) => (
              <button key={id} type="button" role="tab" id={`apps-tab-${id}`} aria-controls="apps-tabpanel" aria-label={TAB_LABEL[id]} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} data-apps-tab={id} onClick={() => setTab(id)}
                className={cn("h-[26px] min-w-0 shrink truncate rounded-full px-3 text-[13px] leading-[18px] transition-colors motion-reduce:transition-none",
                  tab === id ? "bg-ink/[0.1] font-medium text-ink" : "text-ink-secondary hover:text-ink")}>
                {TAB_LABEL[id]}
                {Boolean(TAB_COUNT[id]) && <span aria-hidden="true" className="ms-1 tabular-nums text-ink-tertiary">{TAB_COUNT[id]}</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-hairline/40 bg-inset px-3 py-2">
            <Search size={15} className="shrink-0 text-ink-secondary" />
            <input
              className="w-full bg-transparent text-[14px] text-ink placeholder:text-ink-secondary focus:outline-none"
              placeholder={t("publishedApps.search.placeholder")}
              aria-label={t("publishedApps.search.placeholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && <button type="button" className="shrink-0 text-ink-secondary hover:text-ink" aria-label={t("common.clear")} onClick={() => setQuery("")}><X size={15} /></button>}
          </div>
          <div role="tabpanel" id="apps-tabpanel" aria-labelledby={`apps-tab-${tab}`}>
            {tab === "local" && <LocalAppsSection place={state.cloudHome ? "cloud" : "computer"} query={query} hideTitle />}
            {tab === "desktop" && <DesktopAppsSection query={query} hideTitle onOpenChat={openChatTab} />}
            {tab === "published" && (
              <section aria-labelledby="published-apps-title">
                <h2 id="published-apps-title" className="sr-only">{t("publishedApps.section.published")}</h2>
                {apps && included && <p data-included-apps={`${included.used}/${included.max}`} className="mb-3 text-[13px] text-ink-secondary">{t("publishedApps.included.used", included)}</p>}
                {failed && !apps ? (
                  <section role="alert" className="px-6 py-16 text-center">
                    <p className="text-[14px] text-ink-secondary">{t("publishedApps.loadFailed")}</p>
                    <button type="button" className="ui-button mt-4" onClick={() => void load()}>{t("common.tryAgain")}</button>
                  </section>
                ) : apps && apps.length === 0 ? (
                  <AppsEmpty data="published-apps-empty" big title={t("publishedApps.empty.title")} hint={t("publishedApps.empty.body")} onOpenChat={openChatTab} />
                ) : filteredApps && filteredApps.length === 0 ? (
                  <NoSearchMatches query={query} />
                ) : apps ? (
                  <>
                    <ul aria-label={t("publishedApps.title")} className={APP_GRID}>
                      {visible.map((app) => (
                        <PublishedAppCard key={app.id} app={app} onOpen={openUrl} onPreview={() => preview(app)}
                          onAsk={app.bot.name && chatFor(app, state) ? () => void openChat(app) : undefined} onDelete={() => remove(app)}
                          onOpenWindow={siteInstall ? () => openSiteWindow(app.id) : undefined}
                          install={siteInstall?.available && installEligible(app) ? { installed: isSiteInstalled(app.id), run: () => toggleInstall(app) } : undefined} />
                      ))}
                    </ul>
                    {hasMore && <LoadMoreButton onClick={showMore} />}
                  </>
                ) : null}
              </section>
            )}
          </div>
        </div>
      </div>
    </ToolPage>
  );
}
