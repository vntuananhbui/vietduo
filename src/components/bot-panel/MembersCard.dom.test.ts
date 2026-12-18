// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const openBot = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ bots: [] as unknown[], pendingQueued: {} }));
vi.mock("@/state/store", async (original) => ({
  ...(await original<typeof import("@/state/store")>()),
  openBot,
  useStore: () => ({ state, dispatch: vi.fn() }),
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
  state.bots = [];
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
    state.bots = [engineer, pm];
    flushSync(() => root.render(createElement(MembersCard, { bot: pm })));
    const rows = [...container.querySelectorAll<HTMLElement>("[data-panel-member]")];
    expect(rows.map((row) => row.dataset.panelMember)).toEqual(["pm", "en1"]);
    rows[1]!.click();
    expect(openBot).toHaveBeenCalledTimes(1);
    expect(openBot.mock.calls[0]![1]).toBe(engineer);
  });

  it("renders nothing for a non-DW bot", () => {
    const solo = bot({ id: "solo", section: "Work", installedPackage: undefined });
    state.bots = [solo];
    flushSync(() => root.render(createElement(MembersCard, { bot: solo })));
    expect(container.querySelector("[data-panel-member]")).toBeNull();
  });
});
