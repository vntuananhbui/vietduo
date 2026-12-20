// pnpm release:prepare [patch|minor|major|X.Y.Z] [--dry-run]: gathers changes/ into docs/release-notes/vX.Y.Z.md,
// bumps package.json and deletes the fragments it used (docs/releasing.md).
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { nextVersion, readFragments, renderReleaseNote } from "./change-fragments.mjs";

/** package.json text with only its version changed, so the rest of the file keeps its formatting. */
export function withVersion(packageText, version) {
  let replaced = false;
  const text = packageText.replace(/("version"\s*:\s*")[^"]*(")/, (_, open, close) => {
    replaced = true;
    return `${open}${version}${close}`;
  });
  if (!replaced) throw new Error("package.json has no version field");
  return text;
}

/** What a release would write, without writing it. */
export function planRelease(root, bump = "patch") {
  const fragments = readFragments(root);
  if (fragments.length === 0) throw new Error("changes/ holds no fragment, so there is nothing to release");
  const problems = fragments.flatMap((fragment) => fragment.problems);
  if (problems.length > 0) throw new Error(`fix these fragments first:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  const packageText = readFileSync(join(root, "package.json"), "utf8");
  const version = nextVersion(JSON.parse(packageText).version, bump);
  const notePath = `docs/release-notes/v${version}.md`;
  if (existsSync(join(root, notePath))) throw new Error(`${notePath} already exists`);
  return { version, notePath, note: renderReleaseNote(version, fragments), packageText: withVersion(packageText, version), fragments: fragments.map((fragment) => fragment.path) };
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const bump = args.find((arg) => !arg.startsWith("--")) ?? "patch";
  const root = process.cwd();
  const plan = planRelease(root, bump);
  if (dryRun) {
    console.log(`release:prepare (dry run): v${plan.version} from ${plan.fragments.length} fragment(s)\n\n${plan.note}`);
    return;
  }
  writeFileSync(join(root, plan.notePath), plan.note);
  writeFileSync(join(root, "package.json"), plan.packageText);
  for (const path of plan.fragments) rmSync(join(root, path));
  console.log(`release:prepare: v${plan.version}, ${plan.notePath} from ${plan.fragments.length} fragment(s). Review the note, then commit "Release v${plan.version}".`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`release:prepare: ${error.message}`);
    process.exitCode = 1;
  }
}
