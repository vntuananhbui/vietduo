import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { catalogBlurb, type TeamCatalogEntry } from "@/lib/team-catalog";
import type { TemplateDetails } from "../../shared/share-card";
import { catalogCategories, featuredEntry, LibraryDetail, LibraryExplore } from "./LibraryExplore";

const entry = (slug: string, category: string, extra: Partial<TeamCatalogEntry> = {}): TeamCatalogEntry => ({
  slug, name: slug, summary: `${slug} does things.`, category, manifest: `teams/${slug}/team.vietduoteam.json`, readme: `teams/${slug}/README.md`,
  members: 1, skills: [], requires: { apps: [] }, ...extra,
});
const teams = [entry("launch-crew", "Marketing", { featured: true, outcome: "A launch plan." }), entry("watch", "Strategy"), entry("seo", "Marketing")];
const listing = (searching = false) => renderToStaticMarkup(createElement(LibraryExplore, { teams, searching, busy: null, onDetails: () => {}, onAdd: () => {} }));

describe("the store's Explore tab", () => {
  it("counts the categories A to Z", () => {
    expect(catalogCategories(teams)).toEqual([{ name: "Marketing", count: 2 }, { name: "Strategy", count: 1 }]);
  });

  it("features the first marked template on the plain listing only", () => {
    expect(featuredEntry(teams, false)?.slug).toBe("launch-crew");
    expect(featuredEntry(teams, true)).toBeUndefined();
    expect(listing()).toContain('data-library-featured="launch-crew"');
    expect(listing(true)).not.toContain("data-library-featured");
  });

  it("shows every template as a card with See details and Add", () => {
    const html = listing();
    for (const team of teams) expect(html).toContain(`data-catalog-template="${team.slug}"`);
    expect(html.match(/See details/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Add launch-crew"');
  });

  it("leaves out an outcome that only repeats the summary", () => {
    expect(catalogBlurb(entry("a", "X", { outcome: "Same." , summary: "Same." }))).toEqual({ summary: "Same." });
    expect(catalogBlurb(entry("b", "X", { outcome: "A plan." }))).toEqual({ summary: "b does things.", outcome: "A plan." });
  });
});

describe("a template's detail page", () => {
  const details: TemplateDetails = {
    scope: "department", name: "Launch Crew", tagline: "Ships launches.", summary: "Two bots that plan and ship.",
    bots: [{ key: "nova", name: "Nova", title: "Planner", color: "purple", skills: [], lead: true }, { key: "quill", name: "Quill", title: "Writer", color: "coral", skills: [] }],
    skills: [{ name: "launch-plan", description: "Plans a launch." }],
    routines: [{ name: "Weekly review", bot: "Nova", prompt: "Review the week." }],
    apps: [{ label: "Google Sheets", reason: "Writes the plan." }],
    groupChats: [{ name: "Launch Room", members: ["Nova", "Quill"] }],
  };
  const page = renderToStaticMarkup(createElement(LibraryDetail, { details, entry: teams[0]!, onBack: () => {}, addPanel: createElement("button", null, "ADD") }));

  it("shows who comes, what they carry, what runs on its own and the apps, with the add panel", () => {
    for (const text of ["Launch Crew", "Ships launches.", "A launch plan.", "Nova", "Chief of Staff", "Quill", "Writer", "launch-plan", "Weekly review", "Run by Nova", "Google Sheets", "Writes the plan.", "Launch Room", "ADD"]) {
      expect(page).toContain(text);
    }
  });
});

describe("the category filter", () => {
  it("lapses to All when a search leaves the chosen category with no matches", async () => {
    const { act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { Window } = await import("happy-dom");
    const win = new Window();
    const g = globalThis as Record<string, unknown>;
    Object.assign(g, { window: win, document: win.document, IS_REACT_ACT_ENVIRONMENT: true });
    const host = win.document.createElement("div");
    win.document.body.append(host);
    const root = createRoot(host as unknown as HTMLElement);
    const render = (list: TeamCatalogEntry[], searching: boolean) =>
      act(() => root.render(createElement(LibraryExplore, { teams: list, searching, busy: null, onDetails: () => {}, onAdd: () => {} })));
    await render(teams, false);
    const strategy = [...host.querySelectorAll("button[aria-pressed]")].find((b) => b.textContent?.startsWith("Strategy"))!;
    await act(async () => { (strategy as unknown as HTMLElement).click(); });
    expect(host.querySelectorAll("[data-catalog-template]")).toHaveLength(1);
    // The search now matches only Marketing templates.
    await render(teams.filter((t) => t.category === "Marketing"), true);
    expect(host.querySelectorAll("[data-catalog-template]")).toHaveLength(2);
    await act(async () => root.unmount());
    await win.happyDOM.close();
  });
});
