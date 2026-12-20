// VietDuo with its Cloud and the updates question switched off (src/lib/vietduo-features.ts), as it ships.
import { beforeEach, describe, expect, it } from "vitest";
import { setVietduoFeatures } from "@/testing/vietduo-features";
import { introChips, setupSteps } from "@/lib/default-bot";
import { CLOUD_NOTICE, CLOUD_OFFER_NOTICE, NOTICES, PHONE_UPDATE_NOTICE, TEAMS_NOTICE, UPDATES_CONSENT_NOTICE, nextNotice, noticeHidden, type NoticeFacts, type NoticeId } from "@/lib/notices";
import { createTeamAction, teamsAction } from "@/lib/teams-whats-new";
import { whatsNewCarousel } from "@/lib/whats-new";
import { initialState, reducer } from "@/state/store";
import { connectPhoneItem } from "@/components/SidebarProfileMenu";
import { updatesConsentBridge } from "@/components/UpdatesConsent";
import { reachAwakeLine, reachAwakeNeedsRoute, reachFoldLine, reachTitle } from "@/lib/reach-title";
import { SETTINGS_INDEX } from "@/components/settings/settings-index";
import { t, setLocale } from "@/lib/i18n";

const allDue = (): NoticeFacts => Object.fromEntries(NOTICES.map(id => [id, false])) as NoticeFacts;

describe("VietDuo with the Cloud and the updates question off", () => {
  beforeEach(() => setVietduoFeatures({ cloud: false, updatesConsent: false }));

  it("never shows a Cloud, Team, phone or updates notice, whatever its facts say", () => {
    for (const id of [TEAMS_NOTICE, PHONE_UPDATE_NOTICE, CLOUD_OFFER_NOTICE, CLOUD_NOTICE, UPDATES_CONSENT_NOTICE] as NoticeId[]) {
      expect(noticeHidden(id)).toBe(true);
      expect(nextNotice({ ...allDue(), [id]: true }, () => false)).toBeNull();
    }
  });

  it("offers no Get a team, in either mode, and What's new sells no Cloud or Team", () => {
    expect(teamsAction({ team: null, viewer: null, account: null, canAddCloud: true })).toEqual({ kind: "got-it" });
    expect(createTeamAction({ team: false, account: null, canAddCloud: true, branded: false, organization: false, promotions: true, remote: false })).toBeNull();
    expect(whatsNewCarousel({ plans: "none", team: { kind: "start", inApp: true, url: "https://cloud.example" }, server: false, modelgo: false, addKey: false, together: true })).toBe("none");
  });

  it("leaves Connect your phone and Add a Cloud out of the first steps, in Advanced and Simple mode", () => {
    const facts = { aiReady: true, ownBots: 0, onCloud: false, team: false, remote: false, promotions: true };
    expect(setupSteps(facts)).toEqual(["bots", "apps"]);
    expect(introChips({ ...facts, importFound: true })).toEqual(["apps", "import"]);
  });

  it("has no Connect your phone in the account menu, and Add a Cloud opens nothing", () => {
    expect(connectPhoneItem({ kind: "none" } as never, () => {})).toBeNull();
    expect(reducer(initialState, { type: "openCloudAdd", source: "app_settings" })).toBe(initialState);
  });

  it("titles the reach section Remote access, and none of its lines or search entries names a phone", () => {
    setLocale("en");
    expect(reachTitle()).toBe("remote.title");
    for (const key of [reachFoldLine(), reachAwakeLine(), reachAwakeNeedsRoute()]) expect(t(key)).not.toMatch(/phone/i);
    const reach = SETTINGS_INDEX.filter(entry => entry.anchor === "reach");
    expect(reach.length).toBeGreaterThan(0);
    for (const entry of reach) expect(entry.sectionKey).toBe("remote.title");
  });

  it("never asks for updates emails", () => {
    expect(updatesConsentBridge()).toBeUndefined();
  });
});

describe("VietDuo with the Cloud on", () => {
  it("keeps upstream's Cloud: Add a Cloud opens and the phone step is offered", () => {
    expect(reducer(initialState, { type: "openCloudAdd", source: "app_settings" }).cloudAdd).toEqual({ source: "app_settings" });
    expect(setupSteps({ aiReady: true, ownBots: 0, onCloud: false, team: false, remote: false, promotions: true })).toContain("phone");
  });
});
