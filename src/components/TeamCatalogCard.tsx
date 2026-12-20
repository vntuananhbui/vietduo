import { BookOpen, Check, Clock, Loader2, Plug, Plus } from "lucide-react";

import { t } from "@/lib/i18n";
import { catalogBlurb, catalogCopy, catalogFaces, type TeamCatalogEntry } from "@/lib/team-catalog";
import { creditShown } from "@/lib/template-share";
import { TemplateFaces } from "./TemplateCard";

/** What a card is busy with: reading the template for its detail page, or adding it. */
export type CatalogBusy = { slug: string; action: "details" | "add" } | null;

const detailsButton = "inline-flex h-9 items-center gap-1.5 rounded-full bg-accent/10 px-4 text-[14px] font-semibold text-accent-text ring-1 ring-inset ring-accent/40 hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";
export const addButton = "inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-ink hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";

/** The skills · apps · setup line under a card or the featured banner. */
export function CatalogFacts({ entry }: { entry: TeamCatalogEntry }) {
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[12px] text-ink-secondary">
      {entry.skills.length > 0 && <span className="inline-flex items-center gap-1 whitespace-nowrap"><BookOpen size={13} aria-hidden="true" />
        {entry.skills.length === 1 ? t("template.skillsOne") : t("template.skillsMany", { count: entry.skills.length })}</span>}
      {entry.requires.apps.length > 0 && <span className="inline-flex min-w-0 items-center gap-1"><Plug size={13} aria-hidden="true" className="shrink-0" />
        <span className="truncate" title={entry.requires.apps.join(", ")}>{entry.requires.apps.join(", ")}</span></span>}
      {entry.setupMinutes ? <span className="inline-flex items-center gap-1 whitespace-nowrap"><Clock size={13} aria-hidden="true" />{t("templates.minutes", { count: entry.setupMinutes })}</span> : null}
    </div>
  );
}

/** A community template in the store: every bot's face, what it does and what you get, See details and Add. */
export function TeamCatalogCard({ entry, busy, onDetails, onAdd }: {
  entry: TeamCatalogEntry;
  busy: CatalogBusy;
  onDetails: () => void;
  onAdd: () => void;
}) {
  const copy = catalogCopy(entry);
  const blurb = catalogBlurb(entry);
  const credit = creditShown(entry.author);
  const bots = entry.members === 1 ? t("template.botsOne") : t("template.botsMany", { count: entry.members });
  const mine = busy?.slug === entry.slug;
  return (
    <article data-catalog-template={entry.slug} className="flex flex-col gap-3.5 rounded-2xl border border-hairline/60 bg-card p-5 transition-shadow hover:shadow-md">
      <div>
        <TemplateFaces avatars={catalogFaces(entry)} size={40} on="card" />
        <h4 dir="auto" className="mt-3 truncate text-[16px] font-semibold leading-[22px] text-ink" title={copy.name}>{copy.name}</h4>
        <p dir="auto" className="truncate text-[12px] leading-4 text-ink-secondary">{entry.category} · {bots}</p>
      </div>
      <p dir="auto" className="line-clamp-3 text-[14px] leading-[21px] text-ink">{blurb.summary}</p>
      {blurb.outcome && (
        <div className="flex items-start gap-2.5 border-t border-hairline/60 pt-3.5">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-raised text-ink"><Check size={12} aria-hidden="true" /></span>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold leading-4 text-ink-secondary">{t("market.youGet")}</div>
            <div dir="auto" className="line-clamp-3 text-[13px] leading-[19px] text-ink">{blurb.outcome}</div>
          </div>
        </div>
      )}
      <CatalogFacts entry={entry} />
      {credit && <p dir="auto" data-catalog-published-by className="-mt-2 truncate text-[12px] text-ink-tertiary" title={credit}>{t("template.publishedBy", { name: credit })}</p>}
      <div className="mt-auto flex items-center justify-between gap-2.5">
        <button type="button" onClick={onDetails} disabled={busy !== null} className={detailsButton}>
          {mine && busy.action === "details" && <Loader2 size={13} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          {t("market.seeDetails")}
        </button>
        <button type="button" onClick={onAdd} disabled={busy !== null} aria-label={t("orgLibrary.addAria", { name: copy.name })} className={addButton}>
          {mine && busy.action === "add" ? <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Plus size={14} aria-hidden="true" />}
          {mine && busy.action === "add" ? t("orgLibrary.adding") : t("common.add")}
        </button>
      </div>
    </article>
  );
}
