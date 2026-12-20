import type { ReactNode } from "react";
import { ExternalLink, Github, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

export type LibraryTab = "org" | "explore" | "ready";

function TabButton({ id, tab, onChoose, className, children }: { id: LibraryTab; tab: LibraryTab; onChoose: (tab: LibraryTab) => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" role="tab" data-library-tab={id} aria-selected={tab === id} onClick={() => onChoose(id)}
      className={cn("rounded-lg px-3.5 py-1.5 text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent",
        className, tab === id ? "bg-accent/12 text-accent-text" : "text-ink-secondary hover:bg-ink/[0.06] hover:text-ink")}>
      {children}
    </button>
  );
}

/** The Templates store's one bar: name, the organization's library · Explore · Ready-made bots, search, the community
 * repository and close. A detail page keeps the name and close only. */
export function LibraryTopBar({ tab, onChoose, listing, org, search, onSearch, onRepository, closing, onClose }: {
  tab: LibraryTab;
  onChoose: (tab: LibraryTab) => void;
  /** False on a detail page: no tabs and no search. */
  listing: boolean;
  /** The organization's name, when it has a library. */
  org?: string;
  search: string;
  onSearch: (value: string) => void;
  onRepository: () => void;
  closing: boolean;
  onClose: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-hairline/50 px-6 py-4 sm:px-8">
      <h2 id="team-library-title" className="truncate text-[19px] font-semibold tracking-[-0.01em] text-ink">{t("templates.title")}</h2>
      {listing && (
        <nav className="flex flex-wrap items-center gap-1" role="tablist" aria-label={t("market.source")}>
          {org && <TabButton id="org" tab={tab} onChoose={onChoose} className="max-w-[220px] truncate">{t("orgLibrary.tab", { name: org })}</TabButton>}
          <TabButton id="explore" tab={tab} onChoose={onChoose}>{t("market.explore")}</TabButton>
          <TabButton id="ready" tab={tab} onChoose={onChoose}>{t("readyBots.title")}</TabButton>
        </nav>
      )}
      <div className="ml-auto flex items-center gap-2">
        {listing && tab !== "org" && (
          <label data-library-search className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-hairline/60 bg-card px-3.5 sm:w-[300px]">
            <Search size={16} aria-hidden="true" className="shrink-0 text-ink-secondary" />
            <input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={t("templates.search")} aria-label={t("templates.search")}
              className="min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-tertiary focus:outline-none" />
          </label>
        )}
        {listing && (
          <button type="button" onClick={onRepository} title={t("templates.openRepository")} aria-label={t("templates.openRepository")}
            className="flex items-center gap-1 rounded-lg p-2 text-ink-secondary hover:bg-ink/[0.06] hover:text-ink">
            <Github size={17} aria-hidden="true" /><ExternalLink size={11} aria-hidden="true" />
          </button>
        )}
        <button type="button" onClick={onClose} disabled={closing} aria-label={t("templates.close")}
          className="rounded-lg p-2 text-ink-secondary hover:bg-ink/[0.06] hover:text-ink disabled:opacity-50">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
