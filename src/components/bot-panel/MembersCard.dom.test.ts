// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const openBot = vi.hoisted(() => vi.fn());
vi.mock("@/state/store", async (original) => ({
  ...(await original<typeof import("@/state/store")>()),
  openBot,
}));

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), bots: [] as unknown[], pendingQueued: {} as Record<string, unknown[]> }));
vi.mock("@/state/store-select", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/state/store-select")>(),
  useStoreDispatch: () => fixture.dispatch,
  useStoreSelector: <T,>(select: (state: { bots: unknown[]; pendingQueued: Record<string, unknown[]> }) => T) =>
    select({ bots: fixture.bots, pendingQueued: fixture.pendingQueued }),
}));

import type { Bot } from "@/state/store";

import { MembersCard } from "./MembersCard";

const bot = (overrides: Partial<Bot> = {}): Bot => ({
  id: "pm", threadId: "thread-pm", name: "NganMTK2", title: "PM", chiefOfStaff: true,
  description: "", notifications: true, color: "blue", unread: false, section: "ADLC",
  modelSelection: { instanceId: "claude", model: "test" }, messages: [],
  installedPackage: { id: "qaciduo-adlc", name: "ADLC", release: "3.5.0", requiredApps: [] },
  ...overrides,
});

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  openBot.mockClear();
  fixture.dispatch.mockClear();
  fixture.bots = [];
  fixture.pendingQueued = {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  flushSync(() => root.unmount());
  container.remove();
});

describe("MembersCard", () => {
  it("renders for a DW bot's section, lead first, and opens a member on click", () => {
    const pm = bot();
    const engineer = bot({ id: "en1", name: "AnhBT57", title: "Engineer", chiefOfStaff: false });
    fixture.bots = [engineer, pm];
    flushSync(() => root.render(createElement(MembersCard, { bot: pm })));
    const rows = [...container.querySelectorAll<HTMLElement>("[data-panel-member]")];
    expect(rows.map((row) => row.dataset.panelMember)).toEqual(["pm", "en1"]);
    rows[1]!.click();
    expect(openBot).toHaveBeenCalledTimes(1);
    expect(openBot.mock.calls[0]![0]).toBe(fixture.dispatch);
    expect(openBot.mock.calls[0]![1]).toBe(engineer);
  });

  it("renders nothing for a non-DW bot", () => {
    const solo = bot({ id: "solo", section: "Work", installedPackage: undefined });
    fixture.bots = [solo];
    flushSync(() => root.render(createElement(MembersCard, { bot: solo })));
    expect(container.querySelector("[data-panel-member]")).toBeNull();
  });
});
