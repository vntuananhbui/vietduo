import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { isFragmentPath, nextVersion, parseFragment, readFragments, renderReleaseNote } from "./change-fragments.mjs";
import { planRelease, withVersion } from "./release-prepare.mjs";

const fragment = (fields, body = "Composer không còn treo khi trình duyệt tự dịch trang.") => {
  const all = { type: "fix", area: "chat", "work-item": "123", "user-facing": "yes", "data-format": "no", flag: "none", ...fields };
  return `---\n${Object.entries(all).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n${body}\n`;
};

describe("parseFragment", () => {
  it("reads a valid fragment", () => {
    const { fields, lines, problems } = parseFragment(fragment({}));
    expect(problems).toEqual([]);
    expect(fields.type).toBe("fix");
    expect(lines).toEqual(["Composer không còn treo khi trình duyệt tự dịch trang."]);
  });

  it("reads several bullet lines and ignores trailing comments in the front matter", () => {
    const text = "---\ntype: feature   # a comment\narea: bot\nwork-item: none\nuser-facing: yes\ndata-format: no\nflag: none\n---\n- Một\n- Hai\n";
    expect(parseFragment(text)).toMatchObject({ lines: ["Một", "Hai"], problems: [] });
  });

  it("names each problem", () => {
    const { problems } = parseFragment(fragment({ type: "feat", "work-item": "AB#1", "user-facing": "maybe", flag: undefined }, ""));
    expect(problems.join("\n")).toMatch(/type "feat"/);
    expect(problems.join("\n")).toMatch(/work-item "AB#1"/);
    expect(problems.join("\n")).toMatch(/user-facing "maybe"/);
    expect(problems.join("\n")).toMatch(/missing "flag:"/);
    expect(problems.join("\n")).toMatch(/no release note line/);
  });

  it("accepts release-note yes or no and nothing else", () => {
    expect(parseFragment(fragment({ "release-note": "no" })).problems).toEqual([]);
    expect(parseFragment(fragment({ "release-note": "skip" })).problems.join("\n")).toMatch(/release-note "skip"/);
  });

  it("refuses release-note: no on a data-format change, so the backup warning is never hidden", () => {
    const hidden = parseFragment(fragment({ "release-note": "no", "data-format": "yes" }), "changes/1-a.md");
    expect(hidden.problems.join("\n")).toMatch(/release-note: no cannot hide a data-format: yes change/);
    expect(renderReleaseNote("1.0.3", [hidden])).toContain("## Before you update");
  });

  it("refuses PR numbers in the note and a file without front matter", () => {
    expect(parseFragment(fragment({}, "Sửa lỗi trong PR 530")).problems).toHaveLength(1);
    expect(parseFragment(fragment({}, "Sửa #530")).problems).toHaveLength(1);
    expect(parseFragment("Chỉ có chữ").problems[0]).toMatch(/front matter/);
  });
});

describe("isFragmentPath", () => {
  it("takes markdown files directly in changes/ except the README", () => {
    expect(isFragmentPath("changes/123-x.md")).toBe(true);
    expect(isFragmentPath("changes/README.md")).toBe(false);
    expect(isFragmentPath("changes/sub/1.md")).toBe(false);
    expect(isFragmentPath("docs/changes/1.md")).toBe(false);
  });
});

describe("renderReleaseNote", () => {
  it("groups lines by section and keeps internal, flagged and data-format changes apart", () => {
    const parsed = [
      fragment({ type: "feature" }, "Tính năng A"),
      fragment({}, "Lỗi B"),
      fragment({ type: "security" }, "Bảo mật C"),
      fragment({ type: "internal", "user-facing": "no" }, "Nội bộ D"),
      fragment({ type: "feature", flag: "cloud" }, "Cloud E"),
      fragment({ type: "fix", "data-format": "yes" }, "Dữ liệu F"),
      fragment({ type: "internal", "user-facing": "no", "release-note": "no" }, "Không ghi G"),
    ].map((text) => parseFragment(text));
    expect(renderReleaseNote("1.0.3", parsed)).toBe([
      "# VietDuo 1.0.3",
      "",
      "## New features\n- Tính năng A",
      "",
      "## Fixes\n- Lỗi B\n- Dữ liệu F",
      "",
      "## Security\n- Bảo mật C",
      "",
      "## Before you update\nThis release changes how data is stored. The previous version can still read the new data, but back up before updating.\n- Dữ liệu F",
      "",
      "## Internal notes\n- Nội bộ D\n- Cloud E (hidden behind flag `cloud`)",
      "",
    ].join("\n"));
  });
});

describe("nextVersion", () => {
  it("bumps patch by default, or minor, major or an exact later version", () => {
    expect(nextVersion("1.0.2")).toBe("1.0.3");
    expect(nextVersion("1.0.2", "minor")).toBe("1.1.0");
    expect(nextVersion("1.0.2", "major")).toBe("2.0.0");
    expect(nextVersion("1.0.2", "1.2.0")).toBe("1.2.0");
    expect(() => nextVersion("1.0.2", "1.0.2")).toThrow(/not above/);
    expect(() => nextVersion("1.0.2", "next")).toThrow(/not a version/);
  });
});

describe("release:prepare", () => {
  const checkout = (files) => {
    const root = mkdtempSync(join(tmpdir(), "vd-release-"));
    mkdirSync(join(root, "changes"));
    mkdirSync(join(root, "docs/release-notes"), { recursive: true });
    writeFileSync(join(root, "package.json"), '{\n  "name": "vietduo",\n  "version": "1.0.2",\n  "private": true\n}\n');
    writeFileSync(join(root, "changes/README.md"), "# how\n");
    for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text);
    return root;
  };

  it("plans the note, the version and the fragments to remove, keeping package.json's formatting", () => {
    const root = checkout({ "changes/2-b.md": fragment({}, "Lỗi B"), "changes/1-a.md": fragment({ type: "feature" }, "Tính năng A") });
    const plan = planRelease(root);
    expect(plan.version).toBe("1.0.3");
    expect(plan.notePath).toBe("docs/release-notes/v1.0.3.md");
    expect(plan.fragments).toEqual(["changes/1-a.md", "changes/2-b.md"]);
    expect(plan.note).toBe("# VietDuo 1.0.3\n\n## New features\n- Tính năng A\n\n## Fixes\n- Lỗi B\n");
    expect(plan.packageText).toBe(readFileSync(join(root, "package.json"), "utf8").replace("1.0.2", "1.0.3"));
    expect(readFragments(root)).toHaveLength(2);
  });

  it("refuses an empty changes/, a broken fragment and an existing note", () => {
    expect(() => planRelease(checkout({}))).toThrow(/no fragment/);
    expect(() => planRelease(checkout({ "changes/1-a.md": fragment({ type: "oops" }) }))).toThrow(/type "oops"/);
    expect(() => planRelease(checkout({ "changes/1-a.md": fragment({}), "docs/release-notes/v1.0.3.md": "# old\n" }))).toThrow(/already exists/);
  });

  it("refuses a package.json without a version", () => {
    expect(() => withVersion('{ "name": "x" }', "1.0.0")).toThrow(/no version/);
  });
});
