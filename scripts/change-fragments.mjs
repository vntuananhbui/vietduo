// Release note fragments in changes/: parse, validate, and render them into one release note (changes/README.md).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const FRAGMENT_DIR = "changes";
export const TYPES = ["feature", "fix", "security", "performance", "internal"];
const FIELDS = ["type", "area", "work-item", "user-facing", "data-format", "flag"];
// Optional: "release-note: no" keeps a fragment's line out of the published note; the release still consumes it.
const OPTIONAL = ["release-note"];
const YES_NO = ["yes", "no"];

const SECTIONS = [
  { title: "New features", type: "feature" },
  { title: "Fixes", type: "fix" },
  { title: "Security", type: "security" },
  { title: "Performance", type: "performance" },
];

/** A fragment's file name: anything in changes/ ending in .md except the README. */
export function isFragmentPath(path) {
  const match = /^changes\/([^/]+)\.md$/.exec(path);
  return match !== null && match[1].toLowerCase() !== "readme";
}

/** Parses one fragment. Returns { fields, lines, problems }; a fragment with problems must not be released. */
export function parseFragment(text, name = "fragment") {
  const problems = [];
  const normalized = text.replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(normalized);
  if (!match) return { fields: {}, lines: [], problems: [`${name}: starts with a --- front matter block (see changes/README.md)`] };
  const fields = {};
  for (const raw of match[1].split("\n")) {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (!line) continue;
    const pair = /^([a-z-]+):\s*(.*)$/.exec(line);
    if (!pair) {
      problems.push(`${name}: front matter line "${line}" is not "key: value"`);
      continue;
    }
    if (!FIELDS.includes(pair[1]) && !OPTIONAL.includes(pair[1])) problems.push(`${name}: unknown field "${pair[1]}"; the fields are ${[...FIELDS, ...OPTIONAL].join(", ")}`);
    fields[pair[1]] = pair[2].trim();
  }
  for (const field of FIELDS) if (!(field in fields)) problems.push(`${name}: missing "${field}:"`);
  if (fields.type !== undefined && !TYPES.includes(fields.type)) problems.push(`${name}: type "${fields.type}" is not one of ${TYPES.join(", ")}`);
  if (fields.area !== undefined && !/^[a-z][a-z0-9-]*$/.test(fields.area)) problems.push(`${name}: area "${fields.area}" is not one lowercase word, such as chat`);
  if (fields["work-item"] !== undefined && !/^(?:\d+|none)$/.test(fields["work-item"])) problems.push(`${name}: work-item "${fields["work-item"]}" is not a number or none`);
  for (const field of ["user-facing", "data-format", "release-note"]) {
    if (fields[field] !== undefined && !YES_NO.includes(fields[field])) problems.push(`${name}: ${field} "${fields[field]}" is not yes or no`);
  }
  // A release that changes how data is stored must tell people to back up first, so that warning cannot be hidden.
  if (fields["release-note"] === "no" && fields["data-format"] === "yes") problems.push(`${name}: release-note: no cannot hide a data-format: yes change; the note must tell people to back up before updating`);
  if (fields.flag !== undefined && !/^(?:none|[A-Za-z][\w.-]*)$/.test(fields.flag)) problems.push(`${name}: flag "${fields.flag}" is not none or a flag name`);
  const lines = match[2].split("\n").map((line) => line.trim()).filter(Boolean).map((line) => line.replace(/^[-*]\s+/, ""));
  if (lines.length === 0) problems.push(`${name}: has no release note line under the front matter`);
  for (const line of lines) {
    if (/(?:^|\s)#\d+\b|\bPR\s*\d+\b/i.test(line)) problems.push(`${name}: "${line}" names a PR or issue number; write what changed for the user instead`);
  }
  return { fields, lines, problems };
}

/** Every fragment in a checkout, parsed, sorted by file name. */
export function readFragments(root) {
  const dir = join(root, FRAGMENT_DIR);
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names.filter((file) => isFragmentPath(`${FRAGMENT_DIR}/${file}`)).sort()
    .map((file) => ({ path: `${FRAGMENT_DIR}/${file}`, ...parseFragment(readFileSync(join(dir, file), "utf8"), `${FRAGMENT_DIR}/${file}`) }));
}

/** The release note for a version, from parsed fragments that have no problems. */
export function renderReleaseNote(version, fragments) {
  const sections = new Map(SECTIONS.map(({ title }) => [title, []]));
  const upgrade = [];
  const internal = [];
  for (const { fields, lines } of fragments) {
    const flagged = fields.flag && fields.flag !== "none";
    for (const line of lines) {
      // The backup warning stays even for a hidden line; parseFragment already refuses that combination.
      if (fields["data-format"] === "yes") upgrade.push(line);
      if (fields["release-note"] === "no") continue;
      if (fields["user-facing"] === "no" || fields.type === "internal" || flagged) {
        internal.push(flagged ? `${line} (hidden behind flag \`${fields.flag}\`)` : line);
        continue;
      }
      sections.get(SECTIONS.find((section) => section.type === fields.type).title).push(line);
    }
  }
  const blocks = [`# VietDuo ${version}`];
  for (const [title, items] of sections) if (items.length > 0) blocks.push(`## ${title}\n${items.map((item) => `- ${item}`).join("\n")}`);
  if (upgrade.length > 0) blocks.push(`## Before you update\nThis release changes how data is stored. The previous version can still read the new data, but back up before updating.\n${upgrade.map((item) => `- ${item}`).join("\n")}`);
  if (internal.length > 0) blocks.push(`## Internal notes\n${internal.map((item) => `- ${item}`).join("\n")}`);
  return `${blocks.join("\n\n")}\n`;
}

/** The next version: patch by default, or minor, major, or an exact X.Y.Z above the current one. */
export function nextVersion(current, bump = "patch") {
  const parse = (value) => {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
    if (!match) throw new Error(`"${value}" is not a version like 1.0.3`);
    return match.slice(1).map(Number);
  };
  const [major, minor, patch] = parse(current);
  if (bump === "patch") return `${major}.${minor}.${patch + 1}`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  if (bump === "major") return `${major + 1}.0.0`;
  const exact = parse(bump);
  const later = exact[0] - major || exact[1] - minor || exact[2] - patch;
  if (later <= 0) throw new Error(`${bump} is not above the current version ${current}`);
  return bump;
}
