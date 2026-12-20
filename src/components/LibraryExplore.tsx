// The Templates store's Explore tab (a featured template, categories and the cards) and one template's detail page.
// The cards read the community catalog (/api/team-library/catalog); the detail page reads what the template brings
// (TemplateDetails from Import's preview, the team file or the organization's library).
import { ArrowLeft, Check, ChevronDown, Lock, Loader2, Plus, Repeat } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { catalogBlurb, catalogCopy, catalogFaces, type TeamCatalogEntry } from "@/lib/team-catalog";
import { creditShown } from "@/lib/template-share";
import type { TemplateAvatar, TemplateDetails } from "../../shared/share-card";
import { addButton, CatalogFacts, TeamCatalogCard, type CatalogBusy } from "./TeamCatalogCard";
import { TemplateFaces } from "./TemplateCard";

/** The categories a set of templates falls in, A to Z, with how many each holds. */
export function catalogCategories(teams: readonly TeamCatalogEntry[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const entry of teams) counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count }));
}

/** The template the banner shows: the first the catalog marks featured, only on the plain listing. */
export function featuredEntry(teams: readonly TeamCatalogEntry[], filtered: boolean): TeamCatalogEntry | undefined {
  return filtered ? undefined : teams.find((entry) => entry.featured);
}

function FeaturedBanner({ entry, busy, onDetails, onAdd }: { entry: TeamCatalogEntry; busy: CatalogBusy; onDetails: () => void; onAdd: () => void }) {
  const copy = catalogCopy(entry);
  const blurb = catalogBlurb(entry);
  const faces = catalogFaces(entry);
  const mine = busy?.slug === entry.slug;
  return (
    <section data-library-featured={entry.slug} aria-labelledby="library-featured-title"
      className="grid gap-8 rounded-[20px] border border-accent/25 bg-accent/[0.07] px-6 py-6 sm:px-8 sm:py-7 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-center">
      <div className="flex min-w-0 flex-col gap-3.5">
        <div className="w-fit rounded-full bg-accent/12 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-accent-text">
          {t("market.featured", { category: entry.category })}
        </div>
        <div className="flex min-w-0 items-center gap-3.5">
          <TemplateFaces avatars={faces.slice(0, 1)} size={56} />
          <h3 id="library-featured-title" dir="auto" className="min-w-0 text-[26px] font-bold leading-[32px] tracking-[-0.02em] text-ink">{copy.name}</h3>
        </div>
        <p dir="auto" className="text-[15px] leading-[23px] text-ink-secondary">{blurb.summary}</p>
        <CatalogFacts entry={entry} />
        <div className="mt-1.5 flex flex-wrap gap-2.5">
          <button type="button" onClick={onAdd} disabled={busy !== null} className={cn(addButton, "h-10 px-5")}>
            {mine && busy.action === "add" ? <Loader2 size={15} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Plus size={15} aria-hidden="true" />}
            {mine && busy.action === "add" ? t("orgLibrary.adding") : t("market.addToTeam")}
          </button>
          <button type="button" onClick={onDetails} disabled={busy !== null}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-card px-[18px] text-[14px] font-medium text-ink ring-1 ring-inset ring-hairline hover:bg-raised disabled:opacity-50">
            {mine && busy.action === "details" && <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
            {t("market.seeWhat")}
          </button>
        </div>
      </div>
      <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-card shadow-lg shadow-black/10 ring-1 ring-hairline/60">
        <div className="flex items-center gap-2.5 border-b border-hairline/60 px-4 py-3">
          <TemplateFaces avatars={faces} size={28} on="card" />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[13px] font-semibold text-ink">{t("market.crew")}</div>
            <div className="text-[11.5px] text-ink-tertiary">{entry.members === 1 ? t("template.botsOne") : t("template.botsMany", { count: entry.members })}</div>
          </div>
          <span className="ms-auto size-2 rounded-full bg-success" aria-hidden="true" />
        </div>
        <ul className="flex flex-col gap-2 px-4 py-3.5">
          {faces.slice(0, 5).map((face) => (
            <li key={face.key} className="flex min-w-0 items-center gap-2.5 text-[13px] text-ink">
              <TemplateFaces avatars={[face]} size={24} on="card" /><span dir="auto" className="truncate">{face.name}</span>
            </li>
          ))}
        </ul>
        {blurb.outcome && (
          <div className="border-t border-hairline/60 px-4 py-3">
            <div className="text-[11.5px] font-semibold text-ink-tertiary">{t("market.youGet")}</div>
            <p dir="auto" className="mt-0.5 text-[13px] leading-[1.5] text-ink">{blurb.outcome}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Explore: the featured template, then every template with a category filter. */
export function LibraryExplore({ teams, searching, busy, onDetails, onAdd }: {
  teams: TeamCatalogEntry[];
  searching: boolean;
  busy: CatalogBusy;
  onDetails: (entry: TeamCatalogEntry) => void;
  onAdd: (entry: TeamCatalogEntry) => void;
}) {
  const [category, setCategory] = useState("");
  const categories = catalogCategories(teams);
  // A search can leave the chosen category with no matches (or hide the chips): the filter then lapses to All.
  const active = categories.length > 1 && categories.some((c) => c.name === category) ? category : "";
  const shown = teams.filter((entry) => !active || entry.category === active);
  const featured = featuredEntry(teams, searching || Boolean(active));
  const chip = (on: boolean) => cn("inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] focus-visible:outline-2 focus-visible:outline-accent",
    on ? "bg-ink font-semibold text-panel" : "font-medium text-ink-secondary hover:text-ink");

  return (
    <div className="flex flex-col gap-5">
      {featured && <FeaturedBanner entry={featured} busy={busy} onDetails={() => onDetails(featured)} onAdd={() => onAdd(featured)} />}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-[19px] font-semibold leading-7 text-ink">
          {searching ? t("templates.searchResults") : t("market.all")} <span className="font-medium text-ink-tertiary tabular-nums">{shown.length}</span>
        </h3>
        {categories.length > 1 && (
          <div role="group" aria-label={t("market.category")} className="flex flex-wrap gap-1 rounded-xl bg-card p-1 ring-1 ring-inset ring-hairline/60">
            {[{ name: "", count: teams.length }, ...categories].map(({ name, count }) => (
              <button type="button" key={name || "all"} aria-pressed={active === name} onClick={() => setCategory(name)} className={chip(active === name)}>
                {name || t("market.allCategories")}<span className="font-medium tabular-nums opacity-70">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((entry) => (
          <TeamCatalogCard key={entry.slug} entry={entry} busy={busy} onDetails={() => onDetails(entry)} onAdd={() => onAdd(entry)} />
        ))}
      </div>
    </div>
  );
}

const faceOf = (bot: TemplateDetails["bots"][number]): TemplateAvatar => ({ key: bot.key, name: bot.name, color: bot.color, ...(bot.picture ? { picture: bot.picture } : {}) });

function More({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }) {
  return <button type="button" onClick={onToggle} className="mt-2 text-[13px] font-semibold text-accent-text hover:underline">{open ? t("market.less") : label}</button>;
}

const SKILLS_SHOWN = 10;
const APPS_SHOWN = 3;

/** One template's page: who it brings, what they know, what runs on its own and the apps it needs, with the add panel
 * (the button, owned by the panel that installs) on the side. */
export function LibraryDetail({ details, entry, author, onBack, addPanel }: {
  details: TemplateDetails;
  /** The catalog entry, for a community template: its category, outcome and setup time. */
  entry?: TeamCatalogEntry;
  /** Who publishes it, when the page knows. */
  author?: string;
  onBack: () => void;
  addPanel: ReactNode;
}) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [allSkills, setAllSkills] = useState(false);
  const [allApps, setAllApps] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const copy = entry ? catalogCopy(entry) : undefined;
  const lead = details.bots.find((bot) => bot.lead) ?? details.bots[0];
  const about = [details.summary, details.brief].filter((part) => part?.trim()).join("\n\n");
  const withInstructions = details.bots.filter((bot) => bot.instructions?.trim() || bot.description?.trim());
  const credit = creditShown(author ?? entry?.author);
  const h4 = "mb-2.5 text-[12px] font-bold uppercase tracking-[0.1em] text-ink-tertiary";
  const panel = "mb-3 rounded-2xl border border-hairline/60 bg-raised/60 p-4";
  const meta = [
    credit,
    entry?.category,
    details.bots.length === 1 ? t("template.botsOne") : t("template.botsMany", { count: details.bots.length }),
    details.skills.length > 0 && (details.skills.length === 1 ? t("template.skillsOne") : t("template.skillsMany", { count: details.skills.length })),
    details.apps.length > 0 && (details.apps.length === 1 ? t("template.appsOne") : t("template.appsMany", { count: details.apps.length })),
    entry?.setupMinutes && t("market.setup", { count: entry.setupMinutes }),
  ].filter(Boolean) as string[];

  return (
    <div data-library-detail={entry?.slug ?? details.name} className="min-w-0 pb-8">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-xl border border-hairline/60 bg-panel px-3 py-1.5 text-[13px] text-ink hover:bg-raised">
        <ArrowLeft size={14} aria-hidden="true" />{t("market.back")}
      </button>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {lead && <TemplateFaces avatars={[faceOf(lead)]} size={72} />}
        <div className="min-w-0 flex-1">
          <h3 dir="auto" className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-ink">{details.name}</h3>
          <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[13px] text-ink-secondary">
            {meta.map((part, index) => <span key={part} dir="auto">{index > 0 && "· "}{part}</span>)}
          </div>
        </div>
      </div>
      {(details.tagline || copy?.summary) && <p dir="auto" className="mt-4 max-w-[820px] text-[16px] text-ink">{details.tagline || copy?.summary}</p>}

      <div className="grid grid-cols-1 gap-7 pt-7 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {copy?.outcome && (
            <section className="mb-7"><div className={h4}>{t("market.youGet")}</div>
              <div className="flex gap-2.5 text-[14px] leading-[1.55] text-ink-secondary">
                <i className="mt-0.5 grid size-5 flex-none place-items-center rounded-md bg-accent/15 text-accent-text not-italic"><Check size={12} aria-hidden="true" /></i>
                <span dir="auto">{copy.outcome}</span>
              </div>
            </section>
          )}
          {about && (
            <section className="mb-7"><div className={h4}>{t("market.about")}</div>
              <p dir="auto" className={cn("whitespace-pre-line text-[14px] leading-[1.7] text-ink-secondary", !aboutOpen && "line-clamp-3")}>{about}</p>
              {about.length > 240 && <More open={aboutOpen} onToggle={() => setAboutOpen(!aboutOpen)} label={t("market.more")} />}
            </section>
          )}
          {details.bots.length > 0 && (
            <section className="mb-7"><div className={h4}>{t("market.staff")}</div>
              <div className="flex flex-wrap gap-2">
                {details.bots.map((bot) => (
                  <div key={bot.key} className="flex min-w-0 items-center gap-2.5 rounded-full border border-hairline/60 bg-raised/40 py-1 pe-4 ps-1 text-[13px]" title={bot.description}>
                    <TemplateFaces avatars={[faceOf(bot)]} size={32} />
                    <b dir="auto" className="truncate font-semibold text-ink">{bot.name}</b>
                    {(bot.title || bot.lead) && <span dir="auto" className="truncate text-[12.5px] text-ink-tertiary">{bot.lead ? t("template.lead") : bot.title}</span>}
                  </div>
                ))}
              </div>
              {withInstructions.length > 0 && (
                <div className="mt-3">
                  <button type="button" aria-expanded={instructionsOpen} onClick={() => setInstructionsOpen(!instructionsOpen)}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-text hover:underline">
                    {t("market.instructions")}<ChevronDown size={14} aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", instructionsOpen && "rotate-180")} />
                  </button>
                  {instructionsOpen && (
                    <div className="mt-2 flex flex-col gap-3 rounded-xl border border-hairline/60 bg-raised/40 p-3.5 text-[13px] leading-relaxed text-ink-secondary">
                      {withInstructions.map((bot) => (
                        <div key={bot.key}>
                          {details.bots.length > 1 && <div dir="auto" className="font-medium text-ink">{bot.name}</div>}
                          <p dir="auto" className="whitespace-pre-wrap break-words">{[bot.description, bot.instructions].filter((part) => part?.trim()).join("\n\n")}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
          {details.skills.length > 0 && (
            <section className="mb-7"><div className={h4}>{t("market.skills", { count: details.skills.length })}</div>
              <div className="flex flex-wrap gap-1.5">
                {(allSkills ? details.skills : details.skills.slice(0, SKILLS_SHOWN)).map((skill) => (
                  <span key={skill.name} title={skill.description} className="rounded-lg border border-hairline/60 bg-raised/40 px-2.5 py-1 font-mono text-[12px] text-ink-secondary">{skill.name}</span>
                ))}
                {details.skills.length > SKILLS_SHOWN && (
                  <button type="button" onClick={() => setAllSkills(!allSkills)} className="rounded-lg px-2 py-1 text-[12.5px] font-semibold text-accent-text">
                    {allSkills ? t("market.less") : `+${details.skills.length - SKILLS_SHOWN}`}
                  </button>
                )}
              </div>
            </section>
          )}
          {details.groupChats.length > 0 && (
            <section className="mb-7"><div className={h4}>{t("template.row.groupChats")}</div>
              <ul className="flex flex-col gap-1 text-[13px] text-ink-secondary">
                {details.groupChats.map((room, index) => <li key={`${room.name}-${index}`} dir="auto"><b className="font-semibold text-ink">{room.name}</b> · {room.members.join(", ")}</li>)}
              </ul>
            </section>
          )}
        </div>

        <aside className="min-w-0 self-start lg:sticky lg:top-0">
          <div className={panel}>
            <div className={h4}>{t("market.addTitle")}</div>
            {addPanel}
            <div className="mt-3 flex gap-2 text-[12px] text-ink-secondary"><Lock size={13} aria-hidden="true" className="mt-0.5 shrink-0" /><span>{t("market.safe")}</span></div>
          </div>
          {details.apps.length > 0 && (
            <div className={panel}><div className={h4}>{t("market.connectors")}{details.apps.length > APPS_SHOWN ? ` · ${details.apps.length}` : ""}</div>
              {(allApps ? details.apps : details.apps.slice(0, APPS_SHOWN)).map((app, index) => (
                <div key={`${app.label}-${index}`} className="border-b border-hairline/60 py-2 text-[13px] last:border-b-0 last:pb-0" title={app.reason}>
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="inline-grid size-[22px] place-items-center rounded-[7px] bg-ink text-[11px] font-semibold text-panel">{app.label.slice(0, 1).toUpperCase()}</span>
                    <b dir="auto" className="font-semibold text-ink">{app.label}</b>
                  </div>
                  {app.reason && <p dir="auto" className="mt-1 line-clamp-2 text-[12px] text-ink-secondary">{app.reason}</p>}
                </div>
              ))}
              {details.apps.length > APPS_SHOWN && <More open={allApps} onToggle={() => setAllApps(!allApps)} label={t("market.moreApps", { count: details.apps.length - APPS_SHOWN })} />}
            </div>
          )}
          {details.routines.length > 0 && (
            <div className={panel}><div className={h4}>{t("market.ownWork")}</div>
              <div className="flex flex-col gap-2.5">
                {details.routines.map((routine, index) => (
                  <div key={`${routine.name}-${index}`} className="text-[13px]" title={routine.prompt}>
                    <div className="flex items-center gap-1.5"><Repeat size={13} aria-hidden="true" className="shrink-0 text-ink-tertiary" /><b dir="auto" className="truncate font-semibold text-ink">{routine.name}</b></div>
                    <p dir="auto" className="mt-0.5 text-[12px] text-ink-secondary">{t("market.routineBy", { bot: routine.bot })}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
