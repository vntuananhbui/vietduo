import { describe, expect, it } from "vitest";

import { dwAvatar, dwDisplayName, dwEntryBot, dwMemberOrder, dwMemberStatus, dwSkillChips, dwStatus, isDwSection } from "./dw-sidebar";

describe("isDwSection", () => {
  it("is true once any member came from a package or carries the digital-worker kind", () => {
    expect(isDwSection([{}, {}])).toBe(false);
    expect(isDwSection([{}, { installedPackage: { name: "ADLC" } }])).toBe(true);
    expect(isDwSection([{ kind: "digital-worker" }])).toBe(true);
  });
});

describe("dwEntryBot", () => {
  it("picks the chief, else the first member", () => {
    const pm = { id: "pm", chiefOfStaff: true };
    const engineer = { id: "engineer" };
    expect(dwEntryBot([engineer, pm])).toBe(pm);
    expect(dwEntryBot([engineer, { id: "lead" }])).toBe(engineer);
  });
});

describe("dwDisplayName", () => {
  it("prefers the installed package's name over the raw section name", () => {
    expect(dwDisplayName([{ installedPackage: { name: "ADLC" } }], "qaciduo-adlc")).toBe("ADLC");
    expect(dwDisplayName([{}], "Marketing")).toBe("Marketing");
  });
});

describe("dwSkillChips", () => {
  it("dedupes titles with counts, in first-seen order, capped with a remainder", () => {
    const members = [{ title: "PM" }, { title: "Tech Lead" }, { title: "Engineer" }, { title: "Engineer" }, { title: "Designer" }];
    expect(dwSkillChips(members, 3)).toEqual({
      chips: [{ label: "PM", count: 1 }, { label: "Tech Lead", count: 1 }, { label: "Engineer", count: 2 }],
      more: 1,
    });
  });

  it("drops members with no title and fits everything when under the cap", () => {
    expect(dwSkillChips([{ title: " " }, { title: "PM" }])).toEqual({ chips: [{ label: "PM", count: 1 }], more: 0 });
  });
});

describe("dwAvatar", () => {
  const withAvatar = (url: string, crop?: string) => ({ installedPackage: { name: "X", teamAvatar: { url, crop } } });
  const withEmoji = (emoji: string) => ({ installedPackage: { name: "X", teamEmoji: emoji } });

  it("prefers the DW's own picture over its emoji, over the entry bot's own avatar", () => {
    expect(dwAvatar([{ installedPackage: { name: "X", teamAvatar: { url: "/api/attachments/a.png", crop: "rounded" }, teamEmoji: "💼" } }]))
      .toEqual({ kind: "image", url: "/api/attachments/a.png", crop: "rounded" });
    expect(dwAvatar([withEmoji("💼"), {}])).toEqual({ kind: "emoji", emoji: "💼" });
    expect(dwAvatar([{}, {}])).toEqual({ kind: "entry" });
  });

  it("carries the picture forward only when every member that names one agrees, else falls back", () => {
    expect(dwAvatar([withAvatar("/api/attachments/a.png"), withAvatar("/api/attachments/a.png")])).toEqual({ kind: "image", url: "/api/attachments/a.png", crop: "circle" });
    expect(dwAvatar([withAvatar("/api/attachments/a.png"), withAvatar("/api/attachments/b.png")])).toEqual({ kind: "entry" });
  });

  it("defaults an unrecognized crop to circle", () => {
    expect(dwAvatar([withAvatar("/api/attachments/a.png", "mascot")])).toEqual({ kind: "image", url: "/api/attachments/a.png", crop: "circle" });
  });

  it("falls back from a disagreeing picture to a matching emoji", () => {
    const members = [
      { installedPackage: { name: "X", teamAvatar: { url: "/api/attachments/a.png" }, teamEmoji: "💼" } },
      { installedPackage: { name: "X", teamAvatar: { url: "/api/attachments/b.png" }, teamEmoji: "💼" } },
    ];
    expect(dwAvatar(members)).toEqual({ kind: "emoji", emoji: "💼" });
  });
});

describe("dwStatus", () => {
  const member = (overrides: Partial<Parameters<typeof dwStatus>[0][number]> = {}) =>
    ({ waiting: false, working: false, title: "Engineer", name: "AnhBT57", ...overrides });

  it("needing the person outranks working, which outranks idle", () => {
    expect(dwStatus([member({ waiting: true }), member({ working: true })])).toEqual({ kind: "needsYou", count: 1 });
    expect(dwStatus([member({ working: true }), member()])).toEqual({ kind: "working", title: "Engineer" });
    expect(dwStatus([member(), member()])).toEqual({ kind: "idle" });
  });

  it("counts every member waiting on the person for the badge", () => {
    expect(dwStatus([member({ waiting: true }), member({ waiting: true }), member()])).toEqual({ kind: "needsYou", count: 2 });
  });

  it("falls back to the working member's name when its title is blank", () => {
    expect(dwStatus([member({ working: true, title: " ", name: "HaiTV23" })])).toEqual({ kind: "working", title: "HaiTV23" });
  });
});

describe("dwMemberOrder", () => {
  it("puts the entry bot first, then the rest in their given order", () => {
    const pm = { id: "pm" };
    const engineer = { id: "engineer" };
    const tl = { id: "tl" };
    expect(dwMemberOrder([engineer, tl, pm], pm)).toEqual([pm, engineer, tl]);
    expect(dwMemberOrder([pm, engineer, tl], pm)).toEqual([pm, engineer, tl]);
  });

  it("lists only the entry bot when it is the only member", () => {
    const pm = { id: "pm" };
    expect(dwMemberOrder([pm], pm)).toEqual([pm]);
  });
});

describe("dwMemberStatus", () => {
  it("needing the person outranks working, which outranks idle", () => {
    expect(dwMemberStatus({ waiting: true, working: true })).toBe("needsYou");
    expect(dwMemberStatus({ waiting: false, working: true })).toBe("working");
    expect(dwMemberStatus({ waiting: false, working: false })).toBe("idle");
  });
});
