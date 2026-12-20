// @vitest-environment happy-dom
// VietDuo: with no phone app (src/lib/vietduo-features.ts), Always-on offers Add a computer and no Add your phone.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setLocale } from "@/lib/i18n";
import type { CompanionState, PhoneSetupController } from "./PhoneSetupFlow";

vi.mock("@/state/store", () => ({ useStore: () => ({ state: { config: {} } }), api: async () => ({ sessions: [] }) }));

const { AlwaysOnHomeSection } = await import("./AlwaysOnHomeSection");

const off = { on: false, since: null };
const state: CompanionState = { enabled: true, keepAwake: false, port: 8810, pairing: null, devices: [],
  routes: { wifi: { on: true, since: 1 }, relay: off, tailscale: off, https: off } as CompanionState["routes"] };

let host: HTMLDivElement;
let root: Root;
const $ = (selector: string) => document.querySelector<HTMLButtonElement>(selector);

beforeEach(() => {
  setLocale("en");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  (globalThis as { ogb?: unknown }).ogb = { platform: "darwin", alwaysOnHome: {
    state: async () => ({ available: true, on: true, platform: "darwin", openAtLogin: true, awake: "holding", updates: "by-itself" }), set: vi.fn() } };
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  delete (globalThis as { ogb?: unknown }).ogb;
});

describe("Always-on without a phone app", () => {
  it("has no Add your phone, and Add your other computer leads", async () => {
    const c = { busy: false, accountBusy: false, act: vi.fn() } as unknown as PhoneSetupController;
    flushSync(() => root.render(createElement(AlwaysOnHomeSection, { c, state, onAddPhone: null, onAddComputer: vi.fn(), onConnect: vi.fn() })));
    await vi.waitFor(() => expect($("[data-always-on-add-computer]")).not.toBeNull());
    expect($("[data-always-on-add-phone]")).toBeNull();
    expect($("[data-always-on-add-computer]")!.className).toContain("ui-button-primary");
  });
});
