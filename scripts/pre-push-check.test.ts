import { spawnSync, execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

import { removeTempDir } from "../server/testing/cleanup.ts";
import { branchPushes, checksFor, guardsPassed, pushedCommits, pushedRefs, rulesVerdict } from "./pre-push-check.mjs";

const names = (files: string[]) => checksFor(files).map((check: { name: string }) => check.name);
const guards = (files: string[]) => checksFor(files).find((check: { name: string }) => check.name === "source guards")?.guards ?? [];

describe("what a push's changed files call for", () => {
  it("lints only the changed code", () => {
    const [lint] = checksFor(["server/a.ts", "docs/a.md", "src/b.tsx", "electron/c.mjs"]);
    expect(lint.args).toEqual(["--deny-warnings", "server/a.ts", "src/b.tsx", "electron/c.mjs"]);
  });

  it("checks nothing for docs alone", () => {
    expect(names(["README.md", "docs/ci.md"])).toEqual([]);
  });

  it("checks the catalogs only when one changed", () => {
    expect(names(["src/locales/de.json"])).toContain("locale catalogs");
    expect(names(["server/a.ts"])).not.toContain("locale catalogs");
  });

  it("runs a guard only when a source it reads changed", () => {
    expect(guards(["server/index.ts"])).toEqual(["scripts/testing/file-size-ratchet.test.ts", "src/locales/vocabulary.test.ts"]);
    expect(guards(["scripts/release-ci.mjs"])).toEqual(["scripts/testing/file-size-ratchet.test.ts"]);
    expect(guards(["src/locales/en.json"])).toEqual(["src/locales/vocabulary.test.ts"]);
    expect(guards(["server/a.test.ts", "server/testing/fake.ts"])).toEqual([]);
  });

  it("reads the pushed commits, and a deleted branch sends none", () => {
    const sha = "a".repeat(40);
    expect(pushedCommits(`refs/heads/x ${sha} refs/heads/x ${"0".repeat(40)}\n`)).toEqual([sha]);
    expect(pushedCommits(`(delete) ${"0".repeat(40)} refs/heads/x ${sha}\n`)).toEqual([]);
    expect(pushedCommits("")).toEqual([]);
  });

  it("reads each pushed commit with the ref it goes to", () => {
    const sha = "b".repeat(40);
    expect(pushedRefs(`HEAD ${sha} refs/heads/feature/1-x ${"0".repeat(40)}\n`)).toEqual([{ sha, remoteRef: "refs/heads/feature/1-x" }]);
    expect(pushedRefs(`(delete) ${"0".repeat(40)} refs/heads/x ${sha}\n`)).toEqual([]);
  });

  it("checks the rules for pushed branches only, not tags", () => {
    const sha = "c".repeat(40);
    const zero = "0".repeat(40);
    expect(branchPushes(pushedRefs(`refs/tags/v1.0.3 ${sha} refs/tags/v1.0.3 ${zero}\nHEAD ${sha} refs/heads/feature/1-x ${zero}\n`)))
      .toEqual([{ sha, remoteRef: "refs/heads/feature/1-x" }]);
  });

  it("blocks only on a failed rule, not on a missing dev branch", () => {
    expect(rulesVerdict({ status: 0 })).toBe("passed");
    expect(rulesVerdict({ status: 1 })).toBe("failed");
    expect(rulesVerdict({ status: 3 })).toBe("unknown");
    expect(rulesVerdict({ status: null, error: new Error("spawn") })).toBe("unknown");
  });
});

describe("the VietDuo rules on what is pushed, in a real repository", () => {
  const dirs: string[] = [];
  afterAll(async () => { for (const dir of dirs) await removeTempDir(dir); });
  const fragment = "---\ntype: fix\narea: chat\nwork-item: 1\nuser-facing: yes\ndata-format: no\nflag: none\n---\nSửa lỗi.\n";
  const env = (extra: Record<string, string> = {}) => {
    const clean = { ...process.env };
    for (const key of ["VIETDUO_BASE", "VIETDUO_HEAD", "VIETDUO_BRANCH", "VIETDUO_SKIP_HOOKS"]) delete clean[key];
    return { ...clean, ...extra };
  };

  /** A clone whose only remote branch is origin/main, holding copies of the scripts the hook runs. */
  function mirrorClone({ withMain = true } = {}) {
    const dir = mkdtempSync(join(tmpdir(), "vd-rules-"));
    dirs.push(dir);
    const repo = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd: dir, encoding: "utf8" }).trim();
    repo("init", "-q", "-b", "main");
    mkdirSync(join(dir, "scripts"));
    mkdirSync(join(dir, "changes"));
    for (const file of ["check-vietduo.mjs", "change-fragments.mjs", "pre-push-check.mjs"]) {
      copyFileSync(fileURLToPath(new URL(`./${file}`, import.meta.url)), join(dir, "scripts", file));
    }
    writeFileSync(join(dir, "changes", "README.md"), "fragments\n");
    repo("add", "-A");
    repo("commit", "-q", "-m", "start");
    if (withMain) repo("update-ref", "refs/remotes/origin/main", "HEAD");
    return { dir, repo };
  }
  const rules = (dir: string, extra: Record<string, string>) =>
    spawnSync("node", ["scripts/check-vietduo.mjs"], { cwd: dir, encoding: "utf8", env: env(extra), timeout: 20_000 });

  it("does not block a push from a clone that has only origin/main", () => {
    const { dir, repo } = mirrorClone();
    repo("checkout", "-q", "-b", "feature/1-x");
    writeFileSync(join(dir, "a.txt"), "hello\n");
    writeFileSync(join(dir, "changes", "1-x.md"), fragment);
    repo("add", "-A");
    repo("commit", "-q", "-m", "work");
    const sha = repo("rev-parse", "HEAD");
    const run = spawnSync("node", ["scripts/pre-push-check.mjs"], { cwd: dir, encoding: "utf8", env: env(), timeout: 30_000, input: `refs/heads/feature/1-x ${sha} refs/heads/feature/1-x ${"0".repeat(40)}\n` });
    expect(run.stderr).not.toContain("rules failed");
    expect(run.status).toBe(0);
  });

  it("does not block pushing a release tag", () => {
    const { dir, repo } = mirrorClone();
    repo("update-ref", "refs/remotes/azure/dev", "HEAD");
    repo("checkout", "-q", "-b", "releases");
    writeFileSync(join(dir, "a.txt"), "release\n");
    repo("add", "-A");
    repo("commit", "-q", "-m", "release");
    repo("tag", "-a", "v1.0.3", "-m", "v1.0.3");
    const tag = repo("rev-parse", "v1.0.3");
    const run = spawnSync("node", ["scripts/pre-push-check.mjs"], { cwd: dir, encoding: "utf8", env: env(), timeout: 30_000, input: `refs/tags/v1.0.3 ${tag} refs/tags/v1.0.3 ${"0".repeat(40)}\n` });
    expect(run.stderr).not.toContain("rules failed");
    expect(run.status).toBe(0);
  });

  it("exits 3, not 1, when there is no dev branch at all", () => {
    const { dir, repo } = mirrorClone({ withMain: false });
    expect(rules(dir, { VIETDUO_HEAD: repo("rev-parse", "HEAD") }).status).toBe(3);
  });

  it("does not count an untracked fragment for a pushed commit", () => {
    const { dir, repo } = mirrorClone();
    writeFileSync(join(dir, "a.txt"), "hello\n");
    repo("add", "-A");
    repo("commit", "-q", "-m", "work");
    writeFileSync(join(dir, "changes", "1-x.md"), fragment);
    const head = repo("rev-parse", "HEAD");
    const pushed = rules(dir, { VIETDUO_HEAD: head, VIETDUO_BRANCH: "feature/1-x" });
    expect(pushed.status).toBe(1);
    expect(pushed.stderr).toContain("no release note fragment");
    expect(rules(dir, { VIETDUO_BRANCH: "feature/1-x" }).status).toBe(0);
  });

  it("checks the pushed branch name, not a detached HEAD", () => {
    const { dir, repo } = mirrorClone();
    writeFileSync(join(dir, "a.txt"), "hello\n");
    writeFileSync(join(dir, "changes", "1-x.md"), fragment);
    repo("add", "-A");
    repo("commit", "-q", "-m", "work");
    repo("checkout", "-q", "--detach");
    const head = repo("rev-parse", "HEAD");
    expect(rules(dir, { VIETDUO_HEAD: head, VIETDUO_BRANCH: "feature/1-x" }).status).toBe(0);
    const badName = rules(dir, { VIETDUO_HEAD: head, VIETDUO_BRANCH: "my-work" });
    expect(badName.status).toBe(1);
    expect(badName.stderr).toContain('branch "my-work"');
  });
});

describe("the hook in a checkout without dependencies", () => {
  const dirs: string[] = [];
  afterAll(async () => { for (const dir of dirs) await removeTempDir(dir); });

  function checkout() {
    const dir = mkdtempSync(join(tmpdir(), "vd-pre-push-hook-"));
    dirs.push(dir);
    const repo = (...args: string[]) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
    repo("init", "-q");
    repo("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "--allow-empty", "-m", "start");
    mkdirSync(join(dir, "hooks"));
    const hook = join(dir, "hooks", "pre-push");
    copyFileSync(fileURLToPath(new URL("./git-hooks/pre-push", import.meta.url)), hook);
    chmodSync(hook, 0o755);
    return { dir, hook };
  }

  it.skipIf(process.platform === "win32")("lets the push go and says CI will check it", () => {
    const { dir, hook } = checkout();
    const run = spawnSync(hook, { cwd: dir, encoding: "utf8", input: "", timeout: 10_000 });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("no dependencies in this checkout");
  });

  it.skipIf(process.platform === "win32")("stays out of the way when skipped", () => {
    const { dir, hook } = checkout();
    writeFileSync(join(dir, "ignored"), "");
    const run = spawnSync(hook, { cwd: dir, encoding: "utf8", input: "", timeout: 10_000, env: { ...process.env, VIETDUO_SKIP_HOOKS: "1" } });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("skipped");
  });
});

describe("what settles the guards", () => {
  it("passes only when Vitest itself says it passed", () => {
    expect(guardsPassed({ success: true, numFailedTests: 0, numFailedTestSuites: 0 })).toBe(true);
  });

  it("fails a suite that could not load, which has no failed test to count", () => {
    expect(guardsPassed({ success: false, numFailedTests: 0, numFailedTestSuites: 1 })).toBe(false);
  });

  it("fails when a test failed, and when the report carries no verdict", () => {
    expect(guardsPassed({ success: false, numFailedTests: 2, numFailedTestSuites: 1 })).toBe(false);
    expect(guardsPassed({ numFailedTests: 0 })).toBe(false);
  });
});
