import { track } from "@/lib/analytics";
import { useStoreDispatch } from "@/state/store-select";
import { t } from "@/lib/i18n";
import { imeComposing } from "@/lib/send-key";
import { addTemplate } from "@/lib/template-add";
import { addImport, previewImport } from "@/lib/template-share";
import { templateDetailsOf } from "@/lib/template-details";
import { orgCardAction, orgPackagePreview, type OrgLibraryListing, type OrgLibraryPackage } from "@/lib/org-library";
import type { PackageDocument } from "../../shared/package-format";
import { COMMUNITY_REPOSITORY_URL, type TemplateDetails } from "../../shared/share-card";
import type { Routine } from "@/lib/routines";
import { openExternalLink } from "@/lib/app-links";
import { api, type Bot, type Group } from "@/state/store";
import { Check, Loader2, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { catalogCopy, catalogFolderLink, catalogMatches, type TeamCatalog, type TeamCatalogEntry } from "@/lib/team-catalog";

import { LibraryDetail, LibraryExplore } from "./LibraryExplore";
import { LibraryTopBar, type LibraryTab } from "./LibraryTopBar";
import { ReadyBotGallery } from "./ReadyBotGallery";
import type { CatalogBusy } from "./TeamCatalogCard";
import { OrgLibraryTab } from "./TeamLibraryPanelOrg";

export interface TeamImportResult {
  name: string;
  members: number;
  presets?: number;
  connections?: number;
}

/** What the preview is of: a community template folder (added through Import, as its link), an older community team
 * (its file, added as a file) or a package from the organization's library. */
type Pending =
  | { details: TemplateDetails; entry: TeamCatalogEntry; link: string; manifest?: undefined; org?: undefined }
  | { details: TemplateDetails; entry: TeamCatalogEntry; manifest: unknown; link?: undefined; org?: undefined }
  | { details: TemplateDetails; entry?: undefined; manifest?: undefined; link?: undefined; org: OrgLibraryPackage };

/** Templates, laid out as a store: the organization's library, Explore (a featured template, categories and the
 * community templates) and the ready-made bots, each template with its own detail page. Import and Share live elsewhere
 * ("+" → Import…, a department's Share). */
export function TeamLibraryPanel({
  onClose,
  onImported,
  returnFocusRef,
}: {
  onClose: () => void;
  onImported: (result: TeamImportResult) => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const dispatch = useStoreDispatch();
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const tabChosen = useRef(false);
  const [tab, setTab] = useState<LibraryTab>("explore");
  const [catalog, setCatalog] = useState<TeamCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [busy, setBusy] = useState<CatalogBusy>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [nestedDialog, setNestedDialog] = useState(false);
  const [orgListing, setOrgListing] = useState<OrgLibraryListing | null>(null);
  const [orgBusy, setOrgBusy] = useState<string | null>(null);
  const [orgNotice, setOrgNotice] = useState("");
  const [orgError, setOrgError] = useState("");

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      // SAFETY: this endpoint is owned by the app and returns TeamCatalog.
      setCatalog((await api("/api/team-library/catalog")) as TeamCatalog);
    } catch (cause) {
      setCatalogError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // A failed Add shows its message under the cards, out of view when the card was further up.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  // A detail page, and the listing it returns to, start at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 });
  }, [pending, tab]);

  const loadOrgLibrary = useCallback(async () => {
    try {
      // SAFETY: this endpoint is owned by the app and returns OrgLibraryListing.
      const listing = (await api("/api/org-library")) as OrgLibraryListing;
      setOrgListing(listing);
      // The organization's own library comes first, unless the person already picked a tab.
      if (listing.organization && !tabChosen.current) setTab("org");
    } catch {
      setOrgListing({ organization: null, packages: [] });
    }
  }, []);

  useEffect(() => {
    void loadOrgLibrary();
  }, [loadOrgLibrary]);

  useEffect(() => {
    dialogRef.current?.focus();
    return () => returnFocusRef.current?.focus();
  }, [returnFocusRef]);

  const back = useCallback(() => {
    setPending(null);
    setError("");
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (nestedDialog || imeComposing(event)) return;
      if (event.key === "Escape" && !importing) {
        event.preventDefault();
        event.stopPropagation();
        if (pending) back();
        else onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      const items = Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((item) => !item.closest("[hidden]"));
      if (!dialog || items.length === 0) return;
      const first = items[0]!;
      const last = items.at(-1)!;
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [back, importing, onClose, pending, nestedDialog]);

  const chooseTab = (next: LibraryTab) => {
    tabChosen.current = true;
    setTab(next);
    setError("");
  };

  /** Where a community template is read from: a folder goes through Import, which adds a one-bot template without
   * making it a department; an older team's file goes through the team import. */
  const libraryLink = (entry: TeamCatalogEntry) => (catalog ? catalogFolderLink(catalog.repositoryUrl, entry) : null);

  const loadLibraryTeam = async (entry: TeamCatalogEntry) => {
    setBusy({ slug: entry.slug, action: "details" });
    setError("");
    try {
      const link = libraryLink(entry);
      if (link) {
        setPending({ details: await previewImport({ url: link }), entry, link });
        return;
      }
      const manifest: unknown = await api(`/api/team-library/teams/${entry.slug}`);
      setPending({ details: templateDetailsOf(manifest), entry, manifest });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const importTeam = async (from: { manifest: unknown } | { link: string }, name: string) => {
    setImporting(true);
    setError("");
    try {
      let added: { bots: unknown[] }, connections = 0, presets = 0;
      if ("link" in from) {
        const response = await addImport({ url: from.link }, dispatch);
        added = response;
        connections = response.appsToConnect ?? 0;
      } else {
        const response = await addTemplate(from.manifest, dispatch);
        added = response;
        connections = response.connections?.length ?? 0;
        presets = response.presets?.length ?? 0;
      }
      track("team_imported", { members: added.bots.length, source: "library", mode: "add", format: "package" });
      onImported({
        name,
        members: added.bots.length,
        ...(connections ? { connections } : {}),
        ...(presets ? { presets } : {}),
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setImporting(false);
    }
  };

  /** Add on a card or the banner: straight in, without the detail page. The server keeps the same rules: new records
   * only, skills off, routines paused. */
  const addLibraryTeam = async (entry: TeamCatalogEntry) => {
    setBusy({ slug: entry.slug, action: "add" });
    setError("");
    try {
      const link = libraryLink(entry);
      // SAFETY: this endpoint is owned by the app and returns the template's manifest.
      await importTeam(link ? { link } : { manifest: await api(`/api/team-library/teams/${entry.slug}`) }, catalogCopy(entry).name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const loadOrgDetails = async (entry: OrgLibraryPackage) => {
    setOrgBusy(entry.packageId);
    setOrgError("");
    try {
      // SAFETY: this endpoint is owned by the app and returns the verified release.
      const preview = (await api(`/api/org-library/packages/${entry.packageId}`)) as { document: PackageDocument };
      setPending({ details: orgPackagePreview(preview.document), org: entry });
      setError("");
    } catch (cause) {
      setOrgError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setOrgBusy(null);
    }
  };

  const addOrgPackage = async (entry: OrgLibraryPackage) => {
    setOrgBusy(entry.packageId);
    setImporting(true);
    setOrgError("");
    setOrgNotice("");
    setError("");
    try {
      // SAFETY: this endpoint is owned by the app and returns the added records.
      const response = (await api("/api/org-library/add", {
        method: "POST",
        body: JSON.stringify({ packageId: entry.packageId }),
      })) as { alreadyAdded: boolean; bots?: Bot[]; groups?: Group[]; routines?: Routine[]; connections?: unknown[] };
      for (const bot of response.bots ?? []) dispatch({ type: "botAdded", bot });
      for (const group of response.groups ?? []) dispatch({ type: "groupPatched", group });
      for (const routine of response.routines ?? []) dispatch({ type: "routinePatched", routine });
      const first = response.bots?.find((bot) => !bot.hidden);
      track("team_imported", { members: response.bots?.length ?? 0, source: "organization", mode: "add", format: "package" });
      if (first) {
        dispatch({ type: "select", id: first.id });
        onImported({
          name: entry.name,
          members: response.bots!.length,
          ...(response.connections?.length ? { connections: response.connections.length } : {}),
        });
        return;
      }
      setPending(null);
      if (!response.alreadyAdded) setOrgNotice(t("orgLibrary.addedSkills", { name: entry.name }));
      await loadOrgLibrary();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      if (pending?.org) setError(message);
      else setOrgError(message);
      await loadOrgLibrary();
    } finally {
      setOrgBusy(null);
      setImporting(false);
    }
  };

  const normalizedSearch = search.trim().toLowerCase();
  const visibleTeams = (catalog?.teams ?? []).filter((entry) => !normalizedSearch || catalogMatches(entry, normalizedSearch));
  const org = orgListing?.organization ?? null;
  const shownTab = tab === "org" && !org ? "explore" : tab;
  const wide = "flex w-full items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-[14px] font-semibold";

  const addPanel = pending && (
    <>
      {pending.org && orgCardAction(pending.org) !== "add" ? (
        <div className={`${wide} bg-success/10 font-medium text-success`}><Check size={15} aria-hidden="true" />{t("orgLibrary.added")}</div>
      ) : (
        <button
          type="button"
          onClick={() => void (pending.org ? addOrgPackage(pending.org) : importTeam(pending.link ? { link: pending.link } : { manifest: pending.manifest }, pending.details.name))}
          disabled={importing}
          {...(pending.org ? { "aria-label": t("orgLibrary.addAria", { name: pending.org.name }) } : {})}
          className={`${wide} bg-accent text-accent-ink hover:bg-accent/90 disabled:opacity-60`}
        >
          {importing ? <Loader2 size={15} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Plus size={15} aria-hidden="true" />}
          {importing ? (pending.org ? t("orgLibrary.adding") : t("templates.importing")) : pending.org ? t("orgLibrary.add") : t("market.addToTeam")}
        </button>
      )}
      {error && <div role="alert" className="mt-2.5 rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</div>}
    </>
  );

  return createPortal(
    // Dim only: a full-window backdrop blur is redrawn every frame without a GPU and keeps the page laggy while it is open.
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 sm:p-6"
      onMouseDown={(event) => event.target === event.currentTarget && !importing && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-library-title"
        tabIndex={-1}
        onKeyDown={(event) => { if (imeComposing(event.nativeEvent) && event.key === "Escape") event.stopPropagation(); }}
        className="animate-pop-in flex h-[min(900px,calc(100dvh-2rem))] w-full max-w-[1240px] flex-col overflow-hidden rounded-2xl border border-hairline/50 bg-panel shadow-2xl shadow-black/50 outline-none"
      >
        <LibraryTopBar
          tab={shownTab}
          onChoose={chooseTab}
          listing={!pending}
          {...(org ? { org: org.name } : {})}
          search={search}
          onSearch={setSearch}
          onRepository={() => void openExternalLink(catalog?.repositoryUrl || COMMUNITY_REPOSITORY_URL).catch(() => {})}
          closing={importing}
          onClose={onClose}
        />
        <div ref={scrollRef} data-template-gallery className="min-h-0 flex-1 overflow-y-auto px-6 pb-7 pt-5 sm:px-8">
          {pending ? (
            <LibraryDetail
              details={pending.details}
              {...(pending.entry ? { entry: pending.entry } : {})}
              {...(pending.org && org ? { author: org.name } : {})}
              onBack={back}
              addPanel={addPanel}
            />
          ) : shownTab === "org" && org ? (
            <OrgLibraryTab
              listing={orgListing as OrgLibraryListing & { organization: { id: string; name: string } }}
              busy={orgBusy}
              notice={orgNotice}
              error={orgError}
              onAdd={(entry) => void addOrgPackage(entry)}
              onDetails={(entry) => void loadOrgDetails(entry)}
            />
          ) : shownTab === "ready" ? (
            <ReadyBotGallery search={search} onDialog={setNestedDialog} onAdded={onClose} />
          ) : (
            <>
              {catalogLoading && (
                <div className="flex items-center justify-center gap-2 py-24 text-[13px] text-ink-secondary">
                  <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> {t("templates.loading")}
                </div>
              )}
              {!catalogLoading && catalogError && (
                <div className="rounded-xl bg-danger/10 p-4 text-[13px] text-danger">
                  <p>{catalogError}</p>
                  <button type="button" onClick={() => void loadCatalog()} className="mt-3 rounded-full bg-raised px-3.5 py-2 text-ink hover:bg-raised-hover">{t("common.tryAgain")}</button>
                </div>
              )}
              {!catalogLoading && catalog && visibleTeams.length > 0 && (
                <LibraryExplore
                  teams={visibleTeams}
                  searching={Boolean(normalizedSearch)}
                  busy={busy}
                  onDetails={(entry) => void loadLibraryTeam(entry)}
                  onAdd={(entry) => void addLibraryTeam(entry)}
                />
              )}
              {error && <div ref={errorRef} role="alert" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</div>}
              {!catalogLoading && catalog && visibleTeams.length === 0 && (
                <div className="flex min-h-56 flex-col items-center justify-center text-center">
                  <div className="text-[14px] font-medium text-ink">{t("templates.noneFound")}</div>
                  <div className="mt-1 text-[13px] text-ink-secondary">{t("templates.tryDifferentSearch")}</div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
