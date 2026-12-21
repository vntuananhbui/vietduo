// VietDuo with Move from Grok Bot switched off (src/lib/vietduo-features.ts), as it ships: no popup, no Settings row, no
// Announcements entry, and bots never send anyone there. VietDuo MCP (Import & export → MCP) is a separate row and stays.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setVietduoFeatures } from "@/testing/vietduo-features";
import { GROK_MOVE_NOTICE, NOTICES, nextNotice, noticeHidden, type NoticeFacts } from "@/lib/notices";
import { BUILT_IN_ANNOUNCEMENTS } from "@/lib/announcement-history";
import { fullContext, SETTINGS_INDEX } from "@/components/settings/settings-index";
import { ImportSettings } from "@/components/ImportSettings";
import { StoreContext } from "@/state/store";
import { setLocale } from "@/lib/i18n";
import type { SetupDetection } from "../../shared/setup-import";
import { findPlaces, placesList } from "../../server/app-settings/places";

const allDue = (): NoticeFacts => Object.fromEntries(NOTICES.map(id => [id, false])) as NoticeFacts;
const importSettings = () => renderToStaticMarkup(createElement(StoreContext.Provider, { value: { state: { config: {} }, dispatch: vi.fn() } as never },
  createElement(ImportSettings, { client: { detect: vi.fn(() => new Promise<SetupDetection>(() => {})), apply: vi.fn() } })));
const grokEntry = () => SETTINGS_INDEX.find(entry => entry.id === "grok-move")!;
const grokAnnouncement = () => BUILT_IN_ANNOUNCEMENTS.find(item => item.id === GROK_MOVE_NOTICE)!;
const facts = { branded: false, organization: false, remote: false, canSave: true, team: false } as never;

describe("VietDuo with Move from Grok Bot off", () => {
  beforeEach(() => {
    setLocale("en");
    setVietduoFeatures({ cloud: false, updatesConsent: false, grokMove: false });
  });

  it("never shows the Move from Grok Bot popup, whatever its facts say", () => {
    expect(noticeHidden(GROK_MOVE_NOTICE)).toBe(true);
    expect(nextNotice({ ...allDue(), [GROK_MOVE_NOTICE]: true }, () => false)).toBeNull();
  });

  it("has no Move from Grok Bot in Settings → Import & export or its search, and keeps From your AI apps", () => {
    const markup = importSettings();
    expect(markup).not.toContain('data-import-section="grok"');
    expect(markup).not.toContain("data-grok-move-open");
    expect(markup).not.toContain("Move from Grok Bot");
    expect(markup).toContain('data-import-section="apps"');
    expect(grokEntry().when?.(fullContext({}))).toBe(false);
  });

  it("lists no Move from Grok Bot in Announcements", () => {
    expect(grokAnnouncement().for(facts)).toBe(false);
  });

  it("gives bots no directions to Move from Grok Bot, but still to VietDuo MCP", () => {
    // The Move to My Cloud note still names it for a team's Cloud, which VietDuo does not run (CLOUD_FEATURES_ENABLED).
    expect(placesList()).not.toContain("Bring things in → Move from Grok Bot");
    expect(findPlaces("move from grok bot").join("\n")).not.toContain("Bring things in → Move from Grok Bot");
    expect(placesList()).toContain("VietDuo MCP");
  });
});

describe("VietDuo with Move from Grok Bot on", () => {
  it("keeps upstream's popup, Settings row, Announcements entry and directions", () => {
    setLocale("en");
    expect(noticeHidden(GROK_MOVE_NOTICE)).toBe(false);
    expect(importSettings()).toContain('data-import-section="grok"');
    expect(grokEntry().when?.(fullContext({}))).toBe(true);
    expect(grokAnnouncement().for(facts)).toBe(true);
    expect(placesList()).toContain("Bring things in → Move from Grok Bot");
  });
});
