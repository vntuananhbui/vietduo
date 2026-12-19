import { describe, expect, it } from "vitest";

import { chiefFor, meetsVietDuo, createChiefPatch, hiddenFromSidebar, INTRO_CHIPS, introChips, myDefaultBot, setupSteps, someoneElsesDefaultBot } from "./default-bot";
import { partitionSidebarBots } from "./sidebar-layout";
import type { DefaultBotFields } from "../../shared/default-bot";

const bot = (id: string, fields: DefaultBotFields = {}): DefaultBotFields & { id: string } => ({ id, ...fields });

describe("VietDuo in the sidebar", () => {
  it("leaves out a VietDuo whose Show switch is off, and on a Team Cloud other people's, but keeps the viewer's own", () => {
    const bots = [
      bot("vietduo", { defaultBot: {} }),
      bot("ada-duo", { defaultBot: { person: "ada@example.com" } }),
      bot("bea-duo", { defaultBot: { person: "bea@example.com" } }),
      bot("writer"),
    ];
    const shown = (viewerEmail: string | null) => partitionSidebarBots(bots, { viewerEmail }).unsectionedBots.map((entry) => entry.id);
    expect(shown("ada@example.com")).toEqual(["vietduo", "ada-duo", "writer"]);
    expect(shown(null)).toEqual(["vietduo", "writer"]);
    bots[0] = bot("vietduo", { defaultBot: {}, sidebarHidden: true });
    expect(shown(null)).toEqual(["writer"]);
    expect(hiddenFromSidebar(bots[0]!, null)).toBe(true);
    expect(someoneElsesDefaultBot(bots[2]!, "ADA@example.com".toLowerCase())).toBe(true);
  });

  it("keeps a regular bot left with VietDuo's Show switch off (demoted while hidden) in the sidebar", () => {
    const bots = [bot("demoted", { sidebarHidden: true }), bot("writer")];
    expect(hiddenFromSidebar(bots[0]!, null)).toBe(false);
    expect(partitionSidebarBots(bots, { viewerEmail: null }).unsectionedBots.map((entry) => entry.id)).toEqual(["demoted", "writer"]);
  });

  it("finds the viewer's own VietDuo: their own on a team, the place's otherwise, none until the viewer is known", () => {
    const team = [bot("ada-duo", { defaultBot: { person: "ada@example.com" } }), bot("writer")];
    expect(myDefaultBot(team, undefined)).toBeUndefined();
    expect(myDefaultBot(team, "ada@example.com")?.id).toBe("ada-duo");
    expect(myDefaultBot(team, "bea@example.com")).toBeUndefined();
    const place = [bot("writer"), bot("vietduo", { defaultBot: {} })];
    expect(myDefaultBot(place, null)?.id).toBe("vietduo");
    expect(myDefaultBot(place, "owner@example.com")?.id).toBe("vietduo");
  });
});

describe("VietDuo's identity is its mark, never its name", () => {
  it("keeps finding a renamed VietDuo for the Settings switch and the sidebar, and keeps it out of the list while its welcome is open", () => {
    const bots = [bot("writer"), { ...bot("vietduo", { defaultBot: {} }), name: "Jarvis" }];
    expect(myDefaultBot(bots, null)?.id).toBe("vietduo");
    expect(partitionSidebarBots(bots, { viewerEmail: null }).unsectionedBots.map((entry) => entry.id)).toEqual(["writer", "vietduo"]);
    expect(partitionSidebarBots(bots, { viewerEmail: null, welcoming: "vietduo" }).unsectionedBots.map((entry) => entry.id)).toEqual(["writer"]);
  });
});

describe("what VietDuo offers to set up", () => {
  const fresh = { aiReady: false, ownBots: 0, onCloud: false, team: false, remote: false, promotions: true };

  it("in Advanced mode, as on a new install before: an AI, bots, apps, the phone and the Cloud", () => {
    expect(setupSteps(fresh)).toEqual(["ai", "bots", "apps", "phone", "cloud"]);
    expect(setupSteps({ ...fresh, aiReady: true, onCloud: true })).toEqual(["bots", "apps", "phone"]);
    expect(setupSteps({ ...fresh, ownBots: 3 })).toEqual(["ai"]);
    expect(setupSteps({ ...fresh, team: true })).toEqual([]);
  });

  it("in Simple mode, chips for only what its look around found missing, in order: AI, apps, skills, phone, Cloud", () => {
    expect(introChips(fresh)).toEqual(["ai", "apps", "phone", "cloud"]);
    expect(introChips({ ...fresh, aiReady: true, importFound: true })).toEqual(["apps", "import", "phone", "cloud"]);
    expect(introChips({ ...fresh, aiReady: true, appsConnected: true, phonePaired: true })).toEqual(["cloud"]);
    expect(introChips({ ...fresh, aiReady: true, remote: true })).toEqual(["apps", "phone"]);
    expect(introChips({ ...fresh, aiReady: true, onCloud: true, importFound: false })).toEqual(["apps", "phone"]);
    expect(INTRO_CHIPS).toBe(3);
  });

  it("offers to turn notifications on only where they are known to be off, after the phone and before the Cloud", () => {
    expect(introChips({ ...fresh, aiReady: true, notificationsOff: true })).toEqual(["apps", "phone", "notify", "cloud"]);
    expect(introChips({ ...fresh, aiReady: true, appsConnected: true, phonePaired: true, notificationsOff: true })).toEqual(["notify", "cloud"]);
    expect(introChips({ ...fresh, aiReady: true, notificationsOff: false })).not.toContain("notify");
    expect(introChips({ ...fresh, aiReady: true })).not.toContain("notify");
    expect(introChips({ ...fresh, aiReady: true, ownBots: 2, notificationsOff: true })).toEqual([]);
    expect(introChips({ ...fresh, team: true, notificationsOff: true })).toEqual([]);
  });

  it("offers the Cloud only while Promotional messages are on; nothing else changes", () => {
    expect(setupSteps({ ...fresh, promotions: false })).toEqual(["ai", "bots", "apps", "phone"]);
    expect(introChips({ ...fresh, promotions: false })).toEqual(["ai", "apps", "phone"]);
    expect(introChips({ ...fresh, aiReady: true, appsConnected: true, phonePaired: true, notificationsOff: true, promotions: false })).toEqual(["notify"]);
  });

  it("never offers a bot (the sidebar's + adds one), nor nags a person who is set up or a Team Cloud member", () => {
    expect(introChips(fresh)).not.toContain("bots");
    expect(introChips({ ...fresh, aiReady: true, ownBots: 3, importFound: true })).toEqual([]);
    expect(introChips({ ...fresh, ownBots: 3 })).toEqual(["ai"]);
    expect(introChips({ ...fresh, team: true })).toEqual([]);
  });
});

describe("the first run's Chief step", () => {
  const duo = { id: "vietduo", defaultBot: {}, chiefOfStaff: true };

  it("shows for a VietDuo not yet introduced, where it is the Chief or there is none", () => {
    expect(meetsVietDuo([duo], duo)).toBe(true);
    expect(meetsVietDuo([{ ...duo, chiefOfStaff: false }], { ...duo, chiefOfStaff: false })).toBe(true);
  });

  it("is skipped where another bot is the Chief, once VietDuo has met the person, and with no VietDuo", () => {
    const other = { ...duo, chiefOfStaff: false };
    expect(meetsVietDuo([other, { id: "research", chiefOfStaff: true }], other)).toBe(false);
    expect(meetsVietDuo([{ ...duo, welcomed: true }], { ...duo, welcomed: true })).toBe(false);
    expect(meetsVietDuo([{ id: "research" }], undefined)).toBe(false);
  });

  it("keeps a Chief in another department out of it", () => {
    const other = { ...duo, chiefOfStaff: false };
    expect(meetsVietDuo([other, { id: "sales", chiefOfStaff: true, section: "Sales" }], other)).toBe(true);
  });
});

describe("who becomes the Chief of Staff on the first run", () => {
  type Candidate = { id: string; defaultBot?: { person?: string }; chiefOfStaff?: boolean; section?: string; hidden?: boolean };
  const duo: Candidate = { id: "vietduo", defaultBot: {}, chiefOfStaff: true };
  const research: Candidate = { id: "research" };

  it("finds the Chief in VietDuo's own department, never a department's or a hidden one", () => {
    expect(chiefFor([duo, research], duo)?.id).toBe("vietduo");
    expect(chiefFor([{ ...duo, chiefOfStaff: false }, { ...research, chiefOfStaff: true }], duo)?.id).toBe("research");
    expect(chiefFor([{ ...duo, chiefOfStaff: false }, { id: "sales", section: "Sales", chiefOfStaff: true }], duo)).toBeUndefined();
    expect(chiefFor([{ ...duo, chiefOfStaff: false }, { id: "old", chiefOfStaff: true, hidden: true }], duo)).toBeUndefined();
  });

  it("the first run makes VietDuo the Chief only where there is none, and never takes the role from a Chief someone has", () => {
    expect(createChiefPatch({ defaultBot: {} }, undefined)).toEqual({ welcomed: true, chiefOfStaff: true });
    expect(createChiefPatch({ defaultBot: {} }, duo)).toEqual({ welcomed: true });
    expect(createChiefPatch({ defaultBot: {}, sidebarHidden: true }, duo), "back in the sidebar").toEqual({ welcomed: true, sidebarHidden: false });
  });
});
