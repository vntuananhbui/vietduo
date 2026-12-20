#!/usr/bin/env node
// Collects the admin dashboard's phase-1 numbers (no data from users' machines):
//   - downloads per release asset from GitHub Releases (daily snapshots give daily deltas)
//   - pull requests, commits, builds and tags from Azure DevOps
//   - how far VietDuo is behind upstream, from a local vietduo checkout
// Writes public/data.json for the static page and keeps download snapshots in DOWNLOADS_HISTORY_PATH
// (default data/downloads-history.json, ignored by git).
// Every source is optional: a missing token or path leaves that block out and records why under `missing`.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const env = process.env;
const cfg = {
  githubRepo: env.GITHUB_REPO || "vntuananhbui/vietduo",
  githubToken: env.GITHUB_TOKEN || "",
  azdoOrg: env.AZDO_ORG || "casanos",
  azdoProject: env.AZDO_PROJECT || "qaci-duo",
  azdoRepo: env.AZDO_REPO || "vietduo",
  azdoPat: env.AZDO_PAT || "",
  azdoToken: env.AZDO_TOKEN || "",
  // Inside the vietduo monorepo: the repo root is two levels up.
  vietduoPath: env.VIETDUO_REPO_PATH || join(ROOT, "..", ".."),
  upstreamRef: env.UPSTREAM_REF || "upstream/main",
  // The daily download snapshots. Not in git: keep it on the machine that runs collect, outside the checkout if you like.
  historyPath: env.DOWNLOADS_HISTORY_PATH || join(ROOT, "data", "downloads-history.json"),
  days: Number(env.LOOKBACK_DAYS || 90),
};
const DAY = 86_400_000;
const now = new Date();
const since = new Date(now.getTime() - cfg.days * DAY);
const out = { generatedAt: now.toISOString(), lookbackDays: cfg.days, missing: [] };

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "vietduo-admin", ...headers } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url.split("?")[0]}`);
  return res.json();
}

// ---------- GitHub Releases: downloads ----------
async function downloads() {
  const headers = cfg.githubToken ? { Authorization: `Bearer ${cfg.githubToken}` } : {};
  const releases = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await getJson(`https://api.github.com/repos/${cfg.githubRepo}/releases?per_page=100&page=${page}`, headers);
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  const platformOf = (name) => /mac|darwin|\.dmg$/i.test(name) ? "macOS"
    : /win|\.exe$|\.msi$/i.test(name) ? "Windows"
    : /linux|\.deb$|\.rpm$|\.AppImage$/i.test(name) ? "Linux" : "Khác";
  const isInstaller = (name) => !/\.(yml|yaml|blockmap|sig|sha256|txt|json)$/i.test(name);
  const rows = releases.filter((r) => !r.draft).map((r) => {
    const assets = r.assets.filter((a) => isInstaller(a.name)).map((a) => ({ name: a.name, platform: platformOf(a.name), count: a.download_count }));
    return { tag: r.tag_name, name: r.name, publishedAt: r.published_at, prerelease: r.prerelease, total: assets.reduce((s, a) => s + a.count, 0), assets };
  });
  const total = rows.reduce((s, r) => s + r.total, 0);
  const byPlatform = {};
  for (const r of rows) for (const a of r.assets) byPlatform[a.platform] = (byPlatform[a.platform] || 0) + a.count;

  // GitHub only gives running totals: keep one snapshot a day and diff them.
  const histFile = cfg.historyPath;
  const history = existsSync(histFile) ? JSON.parse(readFileSync(histFile, "utf8")) : [];
  const today = now.toISOString().slice(0, 10);
  const snap = { date: today, total, byPlatform };
  const idx = history.findIndex((h) => h.date === today);
  if (idx >= 0) history[idx] = snap; else history.push(snap);
  history.sort((a, b) => a.date.localeCompare(b.date));
  mkdirSync(dirname(histFile), { recursive: true });
  writeFileSync(histFile, JSON.stringify(history, null, 2) + "\n");
  const daily = history.slice(1).map((h, i) => ({ date: h.date, count: Math.max(0, h.total - history[i].total) }));
  return { total, byPlatform, releases: rows, daily, note: "Gồm cả lượt app tự cập nhật tải bản cài; chỉ nên xem là số gần đúng." };
}

// ---------- Azure DevOps: PRs, commits, builds, tags ----------
async function azdo() {
  const auth = cfg.azdoToken ? { Authorization: `Bearer ${cfg.azdoToken}` } : { Authorization: "Basic " + Buffer.from(":" + cfg.azdoPat).toString("base64") };
  const base = `https://dev.azure.com/${encodeURIComponent(cfg.azdoOrg)}/${encodeURIComponent(cfg.azdoProject)}/_apis`;
  const repo = `${base}/git/repositories/${encodeURIComponent(cfg.azdoRepo)}`;
  const v = "api-version=7.1";

  const prs = [];
  for (let skip = 0; skip < 2000; skip += 200) {
    const page = await getJson(`${repo}/pullrequests?searchCriteria.status=all&$top=200&$skip=${skip}&${v}`, auth);
    prs.push(...page.value);
    if (page.value.length < 200) break;
  }
  const prRows = prs
    .filter((p) => new Date(p.creationDate) >= since || p.status === "active")
    .map((p) => ({
      id: p.pullRequestId, title: p.title, author: p.createdBy?.displayName || "",
      status: p.status, isDraft: !!p.isDraft,
      source: (p.sourceRefName || "").replace("refs/heads/", ""), target: (p.targetRefName || "").replace("refs/heads/", ""),
      createdAt: p.creationDate, closedAt: p.closedDate || null,
      reviewers: (p.reviewers || []).map((r) => ({ name: r.displayName, vote: r.vote })),
      url: `https://dev.azure.com/${cfg.azdoOrg}/${cfg.azdoProject}/_git/${cfg.azdoRepo}/pullrequest/${p.pullRequestId}`,
    }));

  const commits = [];
  for (let skip = 0; skip < 5000; skip += 1000) {
    const page = await getJson(`${repo}/commits?searchCriteria.fromDate=${since.toISOString()}&searchCriteria.$top=1000&searchCriteria.$skip=${skip}&${v}`, auth);
    commits.push(...page.value);
    if (page.value.length < 1000) break;
  }
  const commitRows = commits.map((c) => ({ id: c.commitId.slice(0, 10), author: c.author?.name || "", date: c.author?.date, message: (c.comment || "").split("\n")[0] }));

  let buildRows = [];
  try {
    const builds = await getJson(`${base}/build/builds?minTime=${since.toISOString()}&$top=500&${v}`, auth);
    buildRows = builds.value.map((b) => ({ id: b.id, pipeline: b.definition?.name, branch: (b.sourceBranch || "").replace("refs/heads/", ""), status: b.status, result: b.result || null, startedAt: b.startTime, finishedAt: b.finishTime, url: b._links?.web?.href }));
  } catch (e) {
    out.missing.push(`Build: ${e.message}`);
  }

  const tags = await getJson(`${repo}/refs?filter=tags/&${v}`, auth);
  const tagRows = tags.value.map((t) => ({ name: t.name.replace("refs/tags/", ""), objectId: t.objectId }));

  return { prs: prRows, commits: commitRows, builds: buildRows, tags: tagRows };
}

// ---------- Upstream lag, from a local checkout ----------
function upstream() {
  const git = (...args) => execFileSync("git", ["-C", cfg.vietduoPath, ...args], { encoding: "utf8" }).trim();
  const file = join(cfg.vietduoPath, ".upstream-sync");
  const synced = readFileSync(file, "utf8").split("\n").map((l) => l.trim()).find((l) => /^[0-9a-f]{40}$/.test(l));
  if (!synced) throw new Error(".upstream-sync has no commit id");
  const behind = Number(git("rev-list", "--count", `${synced}..${cfg.upstreamRef}`));
  const syncedAt = git("log", "-1", "--format=%cI", synced);
  const upstreamHeadAt = git("log", "-1", "--format=%cI", cfg.upstreamRef);
  const pending = behind ? git("log", "--format=%h|%cI|%s", "-n", "30", `${synced}..${cfg.upstreamRef}`).split("\n").map((l) => { const [id, at, ...s] = l.split("|"); return { id, at, subject: s.join("|") }; }) : [];
  return { syncedCommit: synced.slice(0, 10), syncedCommitAt: syncedAt, behind, upstreamHeadAt, pending, note: "Chỉ tính đến lần git fetch upstream gần nhất trên máy chạy script." };
}

// ---------- Summary numbers for the page ----------
function summarize() {
  const s = {};
  const weekAgo = now.getTime() - 7 * DAY, twoWeeksAgo = now.getTime() - 14 * DAY;
  if (out.azdo) {
    const { prs, commits, builds } = out.azdo;
    const merged = prs.filter((p) => p.status === "completed" && p.closedAt);
    const in7 = merged.filter((p) => new Date(p.closedAt) >= weekAgo);
    const prev7 = merged.filter((p) => new Date(p.closedAt) >= twoWeeksAgo && new Date(p.closedAt) < weekAgo);
    const hours = (p) => (new Date(p.closedAt) - new Date(p.createdAt)) / 3_600_000;
    const median = (xs) => { if (!xs.length) return null; const a = [...xs].sort((x, y) => x - y); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
    const open = prs.filter((p) => p.status === "active");
    s.prMerged7d = in7.length;
    s.prMergedPrev7d = prev7.length;
    s.prMedianHoursToMerge30d = median(merged.filter((p) => new Date(p.closedAt) >= now.getTime() - 30 * DAY).map(hours));
    s.prOpen = open.length;
    s.prOldestOpenDays = open.length ? Math.floor((now - Math.min(...open.map((p) => new Date(p.createdAt)))) / DAY) : 0;
    s.commits7d = commits.filter((c) => new Date(c.date) >= weekAgo).length;
    const weeks = {};
    for (const c of commits) { const d = new Date(c.date); const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY); const k = monday.toISOString().slice(0, 10); weeks[k] = (weeks[k] || 0) + 1; }
    s.commitsByWeek = Object.entries(weeks).sort(([a], [b]) => a.localeCompare(b)).map(([week, count]) => ({ week, count }));
    const done = builds.filter((b) => b.result && new Date(b.finishedAt) >= now.getTime() - 30 * DAY);
    s.buildSuccessRate30d = done.length ? done.filter((b) => b.result === "succeeded").length / done.length : null;
    s.builds30d = done.length;
  }
  if (out.downloads) {
    s.downloadsTotal = out.downloads.total;
    s.downloads7d = out.downloads.daily.filter((d) => new Date(d.date) >= weekAgo).reduce((t, d) => t + d.count, 0);
    s.downloadsHistoryDays = out.downloads.daily.length;
  }
  if (out.upstream) s.upstreamBehind = out.upstream.behind;
  return s;
}

async function step(name, fn, needs) {
  if (needs) { out.missing.push(needs); return; }
  try { out[name] = await fn(); } catch (e) { out.missing.push(`${name}: ${e.message}`); }
}

await step("downloads", downloads);
await step("azdo", azdo, (cfg.azdoPat || cfg.azdoToken) ? null : "azdo: chưa có AZDO_PAT hoặc AZDO_TOKEN (token Azure DevOps chỉ đọc: Code Read, Build Read)");
await step("upstream", upstream, cfg.vietduoPath ? null : "upstream: chưa đặt VIETDUO_REPO_PATH (đường dẫn tới bản checkout vietduo)");
out.summary = summarize();

const file = join(ROOT, "public", "data.json");
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote ${file}`);
for (const m of out.missing) console.log(`  thiếu: ${m}`);
