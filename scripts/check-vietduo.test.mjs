import { describe, expect, it } from "vitest";

import { addedLines, brandWordIn, problemsFor } from "./check-vietduo.mjs";

// Spelled in pieces so the repository never carries the words.
const BRAND = ["Maus", "Bot"].join("");
const FULL = ["Open", BRAND].join("");
const SHORT = ["O", "MB"].join("");

const valid = "---\ntype: fix\narea: chat\nwork-item: 18\nuser-facing: yes\ndata-format: no\nflag: none\n---\nSửa lỗi.\n";
const branchCase = (overrides) => problemsFor({
  branch: "feature/18-dev-process",
  changed: ["src/a.ts", "changes/18-dev-process.md"],
  added: [],
  readFile: () => valid,
  ...overrides,
});

describe("brandWordIn", () => {
  it("finds the upstream brand in its spellings and leaves ordinary words alone", () => {
    expect(brandWordIn(`fork of ${FULL}`)).toBe(BRAND);
    expect(brandWordIn(`the ${BRAND} cloud`)).toBe(BRAND);
    expect(brandWordIn(`${SHORT} Cloud`)).toBe(SHORT);
    expect(brandWordIn(`const box_${SHORT.toLowerCase()}_id = 1`)).toBe(`_${SHORT.toLowerCase()}_`);
    expect(brandWordIn(`X-${SHORT[0]}${SHORT.slice(1).toLowerCase()}-Token`)).not.toBeNull();
    for (const line of ["tomb_stone", "combine", "a tomb-like", "browser 0.36.0-" + SHORT.toLowerCase() + ".1", "VietDuo"]) {
      expect(brandWordIn(line), line).toBeNull();
    }
  });
});

describe("addedLines", () => {
  it("reads added lines with their file and line number from a -U0 diff", () => {
    const diff = [
      "diff --git a/src/a.ts b/src/a.ts",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
      "@@ -3,0 +4,2 @@",
      "+one",
      "+two",
      "@@ -10 +12 @@",
      "-old",
      "+new",
      "diff --git a/gone.ts b/gone.ts",
      "--- a/gone.ts",
      "+++ /dev/null",
      "@@ -1 +0,0 @@",
      "-bye",
    ].join("\n");
    expect(addedLines(diff)).toEqual([
      { file: "src/a.ts", line: 4, text: "one" },
      { file: "src/a.ts", line: 5, text: "two" },
      { file: "src/a.ts", line: 12, text: "new" },
    ]);
  });
});

describe("problemsFor", () => {
  it("passes a named branch with a valid fragment and clean lines", () => {
    expect(branchCase({})).toEqual([]);
  });

  it("asks for a fragment, a branch name and checks the fragment", () => {
    expect(branchCase({ changed: ["src/a.ts"] }).join("\n")).toMatch(/no release note fragment/);
    expect(branchCase({ branch: "my-work" }).join("\n")).toMatch(/branch "my-work"/);
    expect(branchCase({ readFile: () => valid.replace("type: fix", "type: bug") }).join("\n")).toMatch(/type "bug"/);
  });

  it("skips only the branch name on a detached HEAD", () => {
    expect(branchCase({ branch: "HEAD" })).toEqual([]);
    expect(branchCase({ branch: "HEAD", changed: ["src/a.ts"] }).join("\n")).toMatch(/no release note fragment/);
  });

  it("lets a release branch and the long-lived branches go without a fragment", () => {
    expect(branchCase({ branch: "release/v1.0.3", changed: ["package.json", "docs/release-notes/v1.0.3.md"] })).toEqual([]);
    expect(branchCase({ branch: "dev", changed: ["src/a.ts"] })).toEqual([]);
  });

  it("reports brand words on added lines outside the sync tooling", () => {
    const added = [
      { file: "src/a.ts", line: 3, text: `// ${BRAND}` },
      { file: "scripts/upstream/rebrand_rules.py", line: 1, text: FULL },
    ];
    expect(branchCase({ added })).toEqual([`src/a.ts:3: "${BRAND}" is an upstream brand word; VietDuo code and docs never add it`]);
  });
});
