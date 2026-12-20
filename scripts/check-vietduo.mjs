// pnpm check:vietduo: the VietDuo rules a branch must meet before its pull request into dev (CONTRIBUTING.md).
// Checks the branch name, a release note fragment in changes/ and the brand words, against the branch's merge base
// with dev. Prints what to fix and exits 1 when something fails, and 3 when there is no dev branch to compare with.
// Without VIETDUO_HEAD it reads the working tree (a manual run, untracked files included). With VIETDUO_HEAD=<sha>, as
// the pre-push hook runs it, it reads only that commit: what is pushed, not what lies in the checkout. VIETDUO_BASE names
// the branch to compare with and VIETDUO_BRANCH the branch name to check.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { isFragmentPath, parseFragment } from "./change-fragments.mjs";

// Spelled in pieces so this file does not carry the words it looks for.
const BRAND_WORDS = [
  new RegExp(["maus", "\\s*", "bot"].join(""), "i"),
  new RegExp(["open", "maus"].join(""), "i"),
  new RegExp(["\\bO", "MB\\b"].join("")),
  new RegExp(["(?:^|[^a-z])o", "mb[_-]"].join(""), "i"),
];
// Paths whose job is to name the upstream project: the sync tooling and the attribution notice.
const BRAND_ALLOWED = [/^scripts\/upstream\//, /^NOTICE$/];
const BRANCH = /^(?:features?|fix|hotfix|sync|chore|docs|release)\/[a-z0-9][a-z0-9._-]*$/;
const LONG_LIVED = new Set(["dev", "releases"]);

/** The first brand word on a line, or null. */
export function brandWordIn(line) {
  for (const pattern of BRAND_WORDS) {
    const match = pattern.exec(line);
    if (match) return match[0];
  }
  return null;
}

/** Added lines per file from `git diff -U0` output. */
export function addedLines(diff) {
  const added = [];
  let file = null;
  let line = 0;
  for (const raw of diff.split("\n")) {
    if (raw.startsWith("+++ ")) {
      file = raw === "+++ /dev/null" ? null : raw.slice(6);
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
    if (hunk) {
      line = Number(hunk[1]);
      continue;
    }
    if (file && raw.startsWith("+")) added.push({ file, line: line++, text: raw.slice(1) });
  }
  return added;
}

/** Every problem with a branch, as lines to print; empty when it may open its pull request. */
export function problemsFor({ branch, changed, added, readFile }) {
  const problems = [];
  // A detached HEAD has no branch name to check; the hook passes the pushed ref instead.
  if (branch && branch !== "HEAD" && !LONG_LIVED.has(branch) && !BRANCH.test(branch)) {
    problems.push(`branch "${branch}" should be feature/<work item>-<slug>, fix/..., sync/..., chore/..., docs/... or release/...`);
  }
  const fragments = changed.filter(isFragmentPath);
  const releasing = branch?.startsWith("release/") || changed.some((path) => /^docs\/release-notes\/v[\d.]+\.md$/.test(path));
  if (changed.length > 0 && fragments.length === 0 && !releasing && !LONG_LIVED.has(branch)) {
    problems.push("no release note fragment: add changes/<work item>-<slug>.md (see changes/README.md)");
  }
  for (const path of fragments) {
    const text = readFile(path);
    if (text !== null) problems.push(...parseFragment(text, path).problems);
  }
  for (const { file, line, text } of added) {
    if (BRAND_ALLOWED.some((pattern) => pattern.test(file))) continue;
    const word = brandWordIn(text);
    if (word) problems.push(`${file}:${line}: "${word}" is an upstream brand word; VietDuo code and docs never add it`);
  }
  return problems;
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });

/** Thrown when no dev branch is here to compare with: exit 3, so a caller can tell it from a failed rule. */
class NoBase extends Error {}

function resolveBase() {
  const candidates = [process.env.VIETDUO_BASE, "azure/dev", "origin/dev", "dev", "origin/main"].filter(Boolean);
  for (const ref of candidates) {
    try {
      git("rev-parse", "--verify", "--quiet", `${ref}^{commit}`);
      return ref;
    } catch {
      // Not in this clone; try the next name.
    }
  }
  throw new NoBase(`none of ${candidates.join(", ")} exists here; fetch dev or set VIETDUO_BASE`);
}

/** What a commit changes against the base: no working tree, no untracked files. */
function commitChanges(base, head) {
  const changed = git("diff", "--name-only", "--no-renames", "--diff-filter=d", "-z", base, head).split("\0").filter(Boolean);
  const added = addedLines(git("diff", "-U0", "--no-renames", "--no-color", base, head));
  const readFile = (path) => {
    try {
      return git("show", `${head}:${path}`);
    } catch {
      return null;
    }
  };
  return { changed, added, readFile };
}

/** What the checkout changes against the base: committed, uncommitted and untracked. */
function workingTreeChanges(base) {
  const untracked = git("ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean);
  const changed = [...git("diff", "--name-only", "--no-renames", "--diff-filter=d", "-z", base).split("\0").filter(Boolean), ...untracked];
  const added = addedLines(git("diff", "-U0", "--no-renames", "--no-color", base));
  for (const file of untracked) {
    if (!existsSync(file)) continue;
    readFileSync(file, "utf8").split("\n").forEach((text, index) => added.push({ file, line: index + 1, text }));
  }
  return { changed, added, readFile: (path) => (existsSync(path) ? readFileSync(path, "utf8") : null) };
}

function main() {
  const head = process.env.VIETDUO_HEAD || null;
  const base = git("merge-base", resolveBase(), head ?? "HEAD").trim();
  const branch = process.env.VIETDUO_BRANCH || git("rev-parse", "--abbrev-ref", "HEAD").trim();
  const { changed, added, readFile } = head ? commitChanges(base, head) : workingTreeChanges(base);
  const problems = problemsFor({ branch, changed, added, readFile });
  if (problems.length > 0) {
    console.error(`check:vietduo: ${problems.length} problem(s) on ${branch} against ${base.slice(0, 10)}\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  console.log(`check:vietduo: ${changed.length} changed file(s) on ${branch} pass`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`check:vietduo: ${String(error.message).split("\n")[0]}`);
    process.exitCode = error instanceof NoBase ? 3 : 1;
  }
}
