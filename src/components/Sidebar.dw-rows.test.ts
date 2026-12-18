import { Children, isValidElement, type EffectCallback, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState, Bot } from "@/state/store";

const fixture = vi.hoisted(() => ({
  values: [] as unknown[], index: 0, advanced: false, phone: false,
  state: {} as AppState, dispatch: vi.fn(), storage: new Map<string, string>(),
}));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = fixture.index++;
    if (!(index in fixture.values)) fixture.values[index] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    return [fixture.values[index], (next: unknown) => {
      fixture.values[index] = typeof next === "function" ? (next as (value: unknown) => unknown)(fixture.values[index]) : next;
    }];
  },
  useRef: (initial: unknown) => {
    const index = fixture.index++;
    if (!(index in fixture.values)) fixture.values[index] = { current: initial };
    return fixture.values[index];
  },
  useCallback: (callback: unknown) => callback,
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
  useEffect: (_effect: EffectCallback) => {},
  useLayoutEffect: () => {},
}));
vi.mock("react-dom", () => ({ createPortal: (node: ReactNode) => node }));
vi.mock("./MenuMotion", () => ({
  useMenuMotion: (open: boolean) => ({ shown: open, closing: false, className: "", exitProps: {} }),
  useHeldMenuMotion: (value: unknown) => ({ shown: value !== null, value, closing: false, className: "", exitProps: {} }),
}));
vi.mock("./DesktopCapabilities", async () => {
  const { initialDesktopCapabilities } = await import("@/lib/desktop");
  return { useDesktopCapabilities: () => ({ capabilities: initialDesktopCapabilities() }), windowFramed: () => false };
});
vi.mock("@/lib/thread-preferences", () => ({ useShowThreads: () => fixture.advanced }));
vi.mock("@/lib/interface-mode", () => ({ useAdvancedMode: () => fixture.advanced, setAdvancedMode: () => {} }));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => null }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({ state: fixture.state, dispatch: fixture.dispatch }) };
});

import { initialState } from "@/state/store";
import { DW_SECTION_ID, userSectionId } from "@/lib/sidebar-layout";
import { PHONE_LAYOUT } from "@/lib/use-media-query";
import { BotListItem, Sidebar } from "./Sidebar";
import { SidebarDwRow } from "./SidebarDwRow";
import { SidebarSectionHeader } from "./SidebarSectionHeader";
// Sidebar renders the lazily-loaded screen (./lazy-screens), not the eager "./TeamLibraryPanel" export directly.
import { TeamLibraryPanel } from "./lazy-screens";

// Sidebar is wrapped in React.memo; call its inner render function directly, as this file's sibling Sidebar.*.test.ts files do.
const drawSidebar = (Sidebar as unknown as { type: (props: import("react").ComponentProps<typeof Sidebar>) => import("react").ReactNode }).type;

const bot = (id: string, extra: Partial<Bot> = {}): Bot => ({
  id, threadId: `${id}-thread`, name: id, title: "", description: "", notifications: true,
  color: "green", unread: false, modelSelection: { instanceId: "fake", model: "m" }, messages: [], ...extra,
});

type Props = { children?: ReactNode; [key: string]: unknown };
function nodes(value: ReactNode): ReactElement<Props>[] {
  return Children.toArray(value).flatMap((child) => {
    if (!isValidElement<Props>(child)) return [];
    return [child, ...nodes(child.props.children)];
  });
}
function render() {
  fixture.index = 0;
  const root = drawSidebar({ open: false, onClose: () => {} }) as ReactElement<Props>;
  return [root, ...nodes(root.props.children)];
}
const sections = () => render().map((node) => node.props["data-sidebar-section-id"]).filter(Boolean);
const botRows = () => render().filter((node) => node.type === BotListItem).map((node) => node.props as unknown as { bot: Bot });
const dwRows = () => render().filter((node) => node.type === SidebarDwRow).map((node) => node.props as unknown as Parameters<typeof SidebarDwRow>[0]);
const headers = () => render().filter((node) => node.type === SidebarSectionHeader).map((node) => node.props as unknown as { name: string; count?: number });

beforeEach(() => {
  fixture.values = [];
  fixture.advanced = false;
  fixture.phone = false;
  fixture.storage = new Map();
  fixture.dispatch.mockClear();
  fixture.state = { ...initialState, bots: [], groups: [], sections: [] };
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    innerWidth: 1280, innerHeight: 800, ogb: undefined, setTimeout, clearTimeout,
    matchMedia: (query: string) => ({ matches: fixture.phone && query === PHONE_LAYOUT, addEventListener() {}, removeEventListener() {} }),
  }));
  vi.stubGlobal("document", { body: {}, querySelector: () => null });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ sections: [], botIds: [] }), { status: 200 }));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => fixture.storage.get(key) ?? null,
    setItem: (key: string, value: string) => { fixture.storage.set(key, value); },
    removeItem: (key: string) => { fixture.storage.delete(key); },
  });
});
afterEach(() => vi.unstubAllGlobals());

const adlcTeam = [
  bot("pm", { name: "NganMTK2", title: "PM", section: "ADLC", chiefOfStaff: true, installedPackage: { id: "qaciduo-adlc", name: "ADLC", release: "3.5.0", requiredApps: [] } }),
  bot("tl", { name: "HaiTV23", title: "Tech Lead", section: "ADLC", installedPackage: { id: "qaciduo-adlc", name: "ADLC", release: "3.5.0", requiredApps: [] } }),
  bot("en1", { name: "AnhBT57", title: "Engineer", section: "ADLC", installedPackage: { id: "qaciduo-adlc", name: "ADLC", release: "3.5.0", requiredApps: [] } }),
  bot("en2", { name: "TienPTA3", title: "Engineer", section: "ADLC", installedPackage: { id: "qaciduo-adlc", name: "ADLC", release: "3.5.0", requiredApps: [] } }),
];
const handBuiltTeam = [bot("dodo", { section: "Work" }), bot("echo", { section: "Work" })];

describe("a department installed from a package", () => {
  it("collapses into one DW row, named after the package, under one group heading", () => {
    fixture.state = { ...fixture.state, bots: [...adlcTeam, ...handBuiltTeam], sections: ["ADLC", "Work"] };
    expect(sections()).toContain(DW_SECTION_ID);
    expect(sections()).not.toContain(userSectionId("ADLC"));
    const group = dwRows();
    expect(group).toHaveLength(1);
    expect(group[0]!.name).toBe("ADLC");
    expect(group[0]!.jobTitle).toBe("PM");
    expect(group[0]!.entry.id).toBe("pm");
    expect(group[0]!.chips.map((chip) => chip.label)).toEqual(["PM", "Tech Lead", "Engineer"]);
    expect(group[0]!.chips.find((chip) => chip.label === "Engineer")?.count).toBe(2);
    expect(headers().find((header) => header.name === "Your Digital Workers")?.count).toBe(1);
    // No member bot of the package gets its own row, or thread controls, while collapsed into the DW row.
    expect(botRows().map((props) => props.bot.id)).not.toEqual(expect.arrayContaining(["pm", "tl", "en1", "en2"]));
  });

  it("shows the working member's title as the status line and counts members waiting on the person", () => {
    fixture.state = { ...fixture.state, bots: adlcTeam.map((member, index) => index === 2 ? { ...member, busy: true, activity: "working" as const } : member), sections: ["ADLC"] };
    expect(dwRows()[0]!.status).toEqual({ kind: "working", title: "Engineer" });

    fixture.state = { ...fixture.state, bots: adlcTeam.map((member, index) => index < 2 ? { ...member, activity: "waiting-on-you" as const } : member), sections: ["ADLC"] };
    expect(dwRows()[0]!.status).toEqual({ kind: "needsYou", count: 2 });
  });

  it("shows the DW's own installed picture, its emoji once no picture agrees, else the entry bot's avatar", () => {
    const withTeamAvatar = (team: typeof adlcTeam) => team.map((member) => ({
      ...member, installedPackage: { ...member.installedPackage!, teamAvatar: { url: "/api/attachments/team.png", crop: "rounded" as const } },
    }));
    fixture.state = { ...fixture.state, bots: withTeamAvatar(adlcTeam), sections: ["ADLC"] };
    expect(dwRows()[0]!.avatar).toEqual({ kind: "image", url: "/api/attachments/team.png", crop: "rounded" });

    const withTeamEmoji = adlcTeam.map((member) => ({ ...member, installedPackage: { ...member.installedPackage!, teamEmoji: "🛠️" } }));
    fixture.state = { ...fixture.state, bots: withTeamEmoji, sections: ["ADLC"] };
    expect(dwRows()[0]!.avatar).toEqual({ kind: "emoji", emoji: "🛠️" });

    fixture.state = { ...fixture.state, bots: adlcTeam, sections: ["ADLC"] };
    expect(dwRows()[0]!.avatar).toEqual({ kind: "entry" });
  });

  it("leaves a hand-built department exactly as today: one row per member bot, under its own heading", () => {
    fixture.state = { ...fixture.state, bots: handBuiltTeam, sections: ["Work"] };
    expect(sections()).not.toContain(DW_SECTION_ID);
    expect(sections()).toContain(userSectionId("Work"));
    expect(dwRows()).toHaveLength(0);
    expect(botRows().map((props) => props.bot.id)).toEqual(["dodo", "echo"]);
  });

  it("offers Add a new DW at the end of the group, opening the Team Library the Templates entry already uses", () => {
    fixture.state = { ...fixture.state, bots: adlcTeam, sections: ["ADLC"] };
    const addButton = render().find((node) => node.type === "button" && String(node.props.children).includes("Add a new DW"))!;
    (addButton.props.onClick as () => void)();
    expect(render().some((node) => node.type === TeamLibraryPanel)).toBe(true);
  });

  it("renders no per-bot thread list or expand control for a DW row", () => {
    fixture.state = { ...fixture.state, bots: adlcTeam, sections: ["ADLC"] };
    const tree = render();
    // Scoped to the DW section itself: the sidebar's own chrome (e.g. the "+" new-chat button) has unrelated aria-expanded controls.
    const dwSection = tree.find((node) => node.props["data-sidebar-section-id"] === DW_SECTION_ID)!;
    const dwTree = nodes(dwSection.props.children);
    expect(dwTree.some((node) => "aria-expanded" in node.props)).toBe(false);
    expect(dwTree.some((node) => node.props["data-sidebar-activity-row"] !== undefined)).toBe(false);
  });

  it("falls back to advanced mode's ordinary per-bot rows, unchanged", () => {
    fixture.advanced = true;
    fixture.state = { ...fixture.state, bots: adlcTeam, sections: ["ADLC"] };
    expect(sections()).not.toContain(DW_SECTION_ID);
    expect(dwRows()).toHaveLength(0);
    expect(botRows().map((props) => props.bot.id)).toEqual(["pm", "tl", "en1", "en2"]);
  });
});
