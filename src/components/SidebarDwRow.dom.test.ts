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

import type { Bot } from "@/state/store";

import { SidebarDwRow } from "./SidebarDwRow";

const entry: Bot = {
  id: "pm", threadId: "thread-pm", name: "NganMTK2", title: "PM", chiefOfStaff: true,
  description: "", notifications: true, color: "blue", unread: false,
  modelSelection: { instanceId: "claude", model: "test" }, messages: [],
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  openBot.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  flushSync(() => root.unmount());
  container.remove();
});

function mount(extra: Record<string, unknown> = {}) {
  flushSync(() => root.render(createElement(SidebarDwRow, {
    name: "ADLC", jobTitle: "PM", entry, avatar: { kind: "entry" }, status: { kind: "idle" }, chips: [], more: 0, selected: false, dispatch: vi.fn(),
    ...extra,
  })));
}

describe("a DW row's click target", () => {
  it("opens the entry bot's own conversation, by the same openBot every bot row uses", () => {
    mount();
    container.querySelector<HTMLElement>("[data-sidebar-dw-row]")!.click();
    expect(openBot).toHaveBeenCalledTimes(1);
    expect(openBot.mock.calls[0]![1]).toBe(entry);
  });

  it("opens on Enter from the keyboard too", () => {
    mount();
    const row = container.querySelector<HTMLElement>("[data-sidebar-dw-row]")!;
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(openBot).toHaveBeenCalledTimes(1);
  });
});

describe("a DW row's team menu", () => {
  it("opens the team menu for this DW's section from the … button", () => {
    const onMenu = vi.fn();
    mount({ onMenu });
    container.querySelector<HTMLElement>('[aria-haspopup="menu"]')!.click();
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(onMenu.mock.calls[0]![0]).toBeInstanceOf(HTMLButtonElement);
  });

  it("opens the team menu on right-click, without opening the chat", () => {
    const onMenu = vi.fn();
    const onContextMenu = vi.fn();
    mount({ onMenu, onContextMenu });
    container.querySelector<HTMLElement>("[data-sidebar-dw-row]")!
      .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(onContextMenu).toHaveBeenCalledTimes(1);
    expect(openBot).not.toHaveBeenCalled();
  });

  it("renders no … button when no onMenu is given", () => {
    mount();
    expect(container.querySelector('[aria-haspopup="menu"]')).toBeNull();
  });
});
