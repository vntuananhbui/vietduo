# VietDuo

VietDuo is a fork of [OpenMausBot](https://github.com/milind-soni/OpenMausBot), kept for
personal Digital Workers: a roster of chat bots in one app, where every bot is a real agent
(Claude or Codex running locally) with its own personality, model, cloud or local computer, and
connected apps. Talk to them like contacts, watch them work, approve what matters.

## How it works

Two processes. The app holds no transports of its own — it sends typed commands over HTTP and
folds one SSE event stream into state. The harness server owns every agent process and normalizes
each provider's native protocol into one canonical runtime event stream.

| Layer | Where | What it does |
|---|---|---|
| Drivers | `server/drivers/` | One per provider: Claude and Codex over their local CLIs, the ACP engines, and Grok Build, plus a cloud-computer agent. |
| Harness | `server/harness/` | Registry (configs → live instances) and the fan-in event bus every client folds. |
| API | `server/index.ts` | Bots, turns, approvals, model catalog, computer lifecycle, connectors, config — HTTP + SSE. |
| App | `src/` | The chat shell. Server-backed store, one reducer, zero client-side transports. |
| Desktop | `electron/` | macOS, Windows, and Ubuntu shells with an embedded harness and platform capabilities. |

## Repository layout

This is a monorepo. Besides the app (`src/`, `server/`, `electron/`, `shared/`, `packages/`):

- `apps/admin-dashboard/`: the internal admin dashboard (a static page plus `collect.mjs`, which gathers development
  activity, downloads and upstream lag into `public/data.json`). Not part of the pnpm workspace and excluded from the
  upstream sync. Run it with `cd apps/admin-dashboard && node collect.mjs`, then serve `public/`; it needs a read-only
  Azure DevOps token (`AZDO_TOKEN` or `AZDO_PAT`) in the environment, never committed. See its
  [README](apps/admin-dashboard/README.md).

See [`docs/`](docs/) for how individual features work (triggers, memory, team sharing, Composio
connections, the MCP server, self-hosting, and more).

## Dev setup

Requirements: **macOS, Windows, or Ubuntu 24.04 x64**, **Node 24+**, **pnpm**, and at least one
engine logged in: the [`claude`](https://claude.com/claude-code) or
[`codex`](https://github.com/openai/codex) CLI, or Grok Build, which ships with the app.

```sh
pnpm install

pnpm dev:server    # harness server → 127.0.0.1:8799
pnpm dev           # app → http://127.0.0.1:5299
pnpm dev:desktop   # Electron shell; keep the two commands above running
```

Useful commands that exist in [`package.json`](package.json):

```sh
pnpm typecheck     # app + server
pnpm test          # unit, driver, API, and desktop capability tests
pnpm build         # typecheck + production build
pnpm lint          # oxlint
pnpm i18n:check    # locale catalog check
pnpm package:mac   # macOS: DMG + ZIP
pnpm package:win   # Windows: installer + ZIP
pnpm package:linux # Linux x64: .deb + .rpm + AppImage
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the full dev setup, test expectations, and PR
checklist, and [`DESIGN.md`](DESIGN.md) for UI conventions.

## Releasing a new version: always update Announcements

Every release to `releases` (1.0.1, 1.0.2, ...) **must** update the in-app Announcements page
(profile menu → Announcements / What's new). The app reads this list from
[`announcements/releases.json`](announcements/releases.json), which ships inside every build.

1. Write the user-facing note **in English**: `announcements/notes/vX.Y.Z.md`. List only
   **features and fixes** people can see; never mention where the code comes from, syncs or branding.
   Format: each group is a `### ...` heading, each line is `- **Short name:** description.`
   Only **bold** and `code`; no links, no HTML. See
   [`announcements/notes/v1.0.1.md`](announcements/notes/v1.0.1.md) for an example.
2. Add it to the list (date and time default to when the command runs):

   ```sh
   node scripts/release-notes-feed.mjs X.Y.Z announcements/notes/vX.Y.Z.md
   node scripts/check-announcements.mjs   # must print "announcements: valid"
   ```

   The check refuses lines with words like upstream, rebrand, fork. The list keeps the 20 newest releases.
3. Commit `announcements/notes/vX.Y.Z.md` and `announcements/releases.json` **in the version-bump
   commit**, before building and tagging, so a new install already carries its own note.

Detailed release notes for the team stay in `docs/release-notes/`; the files in
`announcements/notes/` are the short user-facing version. How it works: [docs/announcements.md](docs/announcements.md).

## License

[Apache License 2.0](LICENSE), fork of OpenMausBot — see [NOTICE](NOTICE) for the upstream
notice and third-party attributions, and [LICENSING.md](LICENSING.md) for contribution terms.
