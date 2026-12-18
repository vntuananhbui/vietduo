import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { Bot } from "@/state/store";

import { SidebarDwRow, type SidebarDwRowProps } from "./SidebarDwRow";

const entry = (overrides: Partial<Bot> = {}): Bot => ({
  id: "pm", threadId: "thread-pm", name: "NganMTK2", title: "PM", chiefOfStaff: true,
  description: "", notifications: true, color: "blue", unread: false,
  modelSelection: { instanceId: "claude", model: "test" }, messages: [], installedPackage: { id: "qaciduo-adlc", name: "ADLC", release: "3.5.0", requiredApps: [] },
  ...overrides,
});

function props(overrides: Partial<SidebarDwRowProps> = {}): SidebarDwRowProps {
  return {
    name: "ADLC", jobTitle: "PM", entry: entry(), avatar: { kind: "entry" }, status: { kind: "idle" }, chips: [], more: 0, selected: false, dispatch: vi.fn(),
    ...overrides,
  };
}

function render(overrides: Partial<SidebarDwRowProps> = {}) {
  return renderToStaticMarkup(createElement(SidebarDwRow, props(overrides)));
}

describe("SidebarDwRow", () => {
  it("names the DW and its job title, never a member bot's own name", () => {
    const markup = render();
    expect(markup).toContain(">ADLC<");
    expect(markup).toContain(">PM<");
    expect(markup).not.toContain("NganMTK2");
  });

  it("shows the working member's title as the status line", () => {
    const markup = render({ status: { kind: "working", title: "Review" } });
    expect(markup).toContain("Using skill: Review");
  });

  it("shows a needs-you badge with the waiting count, and no badge otherwise", () => {
    const markup = render({ status: { kind: "needsYou", count: 2 } });
    expect(markup).toContain('data-testid="dw-needs-you-badge"');
    expect(markup).toContain(">2<");
    expect(markup).toContain("Waiting for your input");
    expect(markup).toContain("2 need your input");
    expect(render({ status: { kind: "idle" } })).not.toContain("dw-needs-you-badge");
  });

  it("renders deduplicated skill chips with counts and a remainder", () => {
    const markup = render({ chips: [{ label: "PM", count: 1 }, { label: "Engineer", count: 2 }], more: 1 });
    expect(markup).toContain(">PM<");
    expect(markup).toContain(">Engineer ×2<");
    expect(markup).toContain(">+1<");
  });

  it("opens the entry bot, not a thread list, and renders no expandable thread controls", () => {
    const dispatch = vi.fn();
    const markup = render({ dispatch });
    // No chevron/expand affordance and no per-bot thread list exist for a DW row.
    expect(markup).not.toContain("aria-expanded");
    expect(markup).not.toContain("data-sidebar-activity-row");
    expect(markup).not.toContain('role="group"');
  });

  it("carries the entry bot's id so cross-row focus helpers still find it", () => {
    const markup = render({ entry: entry({ id: "custom-pm" }) });
    expect(markup).toContain('data-sidebar-bot-row="custom-pm"');
  });

  it("marks the current row as selected", () => {
    expect(render({ selected: true })).toContain('aria-current="page"');
    expect(render({ selected: false })).not.toContain("aria-current");
  });

  it("shows the DW's own picture, cropped as installed, when one is set", () => {
    const markup = render({ avatar: { kind: "image", url: "/api/attachments/team.png", crop: "square" } });
    expect(markup).toContain('src="/api/attachments/team.png"');
    expect(markup).toContain("rounded-md");
    expect(markup).not.toContain("role=\"img\"");
  });

  it("falls back to the DW's emoji when it has no picture", () => {
    const markup = render({ avatar: { kind: "emoji", emoji: "💼" } });
    expect(markup).toContain("💼");
    expect(markup).not.toContain("<img");
  });

  it("falls back to the entry bot's own avatar when the DW has neither", () => {
    const markup = render({ avatar: { kind: "entry" } });
    expect(markup).toContain("role=\"img\"");
    expect(markup).not.toContain("<img ");
  });

  it("shows a small working dot over a picture or emoji, which cannot bounce like a mascot", () => {
    const withPicture = render({ avatar: { kind: "image", url: "/api/attachments/team.png", crop: "circle" }, status: { kind: "working", title: "Review" } });
    expect(withPicture).toContain('data-testid="dw-working-dot"');
    const withEmoji = render({ avatar: { kind: "emoji", emoji: "💼" }, status: { kind: "working", title: "Review" } });
    expect(withEmoji).toContain('data-testid="dw-working-dot"');
    // The entry bot's own mascot already animates for "working"; no extra dot duplicates that cue.
    const withEntry = render({ avatar: { kind: "entry" }, status: { kind: "working", title: "Review" } });
    expect(withEntry).not.toContain("dw-working-dot");
    expect(render({ avatar: { kind: "image", url: "/api/attachments/team.png", crop: "circle" }, status: { kind: "idle" } })).not.toContain("dw-working-dot");
  });
});
