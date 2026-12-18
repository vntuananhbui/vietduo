# VietDuo TODO: org/registry is temporary (vntuananhbui). Update these files:
- .claude/skills/windows-release/SKILL.md
- .env.example
- .github/CODEOWNERS
- .github/FUNDING.yml
- .github/workflows/ci.yml
- .github/workflows/connector-release.yml
- .github/workflows/docker.yml
- .github/workflows/npm-package.yml
- .github/workflows/package-win.yml
- .github/workflows/prepare-release.yml
- .github/workflows/relay-image.yml
- .github/workflows/release.yml
- .github/workflows/sync-published-release.yml
- CONTRIBUTING.md
- README.md
- SECURITY.md
- compose.yaml
- connector/Dockerfile
- connector/e2e/run.sh
- connector/host/vietduo-update-runner.sh
- connector/src/adopted-home.ts
- connector/src/customer-run.ts
- connector/src/images.ts
- connector/src/protocol.ts
- connector/test/audit.test.ts
- connector/test/customer-run.test.ts
- connector/test/home.test.ts
- connector/test/host.test.ts
- connector/test/images.test.ts
- connector/test/install-script.test.ts
- connector/test/jobs.test.ts
- connector/test/protocol.test.ts
- connector/test/self-update.test.ts
- connector/test/update-runner.test.ts
- deploy/.env.example
- deploy/docker-compose.yml
- deploy/e2e/podman.sh
- deploy/e2e/run.sh
- deploy/e2e/update-npm.sh
- deploy/e2e/update.sh
- deploy/install.sh
- deploy/local/Dockerfile
- deploy/podman/install.sh
- deploy/update-npm.sh
- deploy/update.sh
- docs/analytics.md
- docs/announcements.md
- docs/ci.md
- docs/cloud-pro.md
- docs/computer-use-integration.md
- docs/deploy-vps.md
- docs/linux-desktop.md
- docs/releasing.md
- docs/self-hosting.md
- docs/team-sharing.md
- docs/verification/group-local-vm.md
- docs/verification/live-calls.md
- docs/verification/tool-selection.md
- electron-builder.yml
- electron/launch-probes.node-test.mjs
- electron/package-install-command.mjs
- package.json
- packages/phone-protocol/src/share-card.ts
- relay/rust/README.md
- scripts/build-npm-package.mjs
- scripts/check-announcements.test.mjs
- scripts/ci-workflow.test.ts
- scripts/defender-check-win.mjs
- scripts/server-installer.test.ts
- scripts/testing/ci-retry-list.json
- scripts/testing/deploy-update-podman.test.ts
- scripts/testing/deploy-update.test.ts
- scripts/testing/podman-installer.test.ts
- scripts/testing/stable-channel.test.ts
- scripts/testing/update-runner.test.ts
- scripts/verify-codex-browser-acceptance.ts
- scripts/verify-linux-package.mjs
- server/announcements/prompts.test.ts
- server/bot-box/detect.test.ts
- server/browser-engine-release.ts
- server/browser-engine.test.ts
- server/browser/chrome/host-setup.ts
- server/model-manifest/manifest.ts
- server/share-skill-files.test.ts
- server/share.test.ts
- server/team-library-pictures.test.ts
- server/team-library.test.ts
- server/team-library.ts
- server/thread-rows/flag.ts
- server/tool-schema-profile.ts
- server/update-check.test.ts
- server/update-check.ts
- server/webhooks.ts
- shared/announcements.test.ts
- shared/announcements.ts
- shared/prompts-flag.ts
- shared/release-notes.test.ts
- shared/release-notes.ts
- src/components/ChatMarkdown.test.ts
- src/components/CloudCancelPlan.tsx
- src/components/CustomDomainSettings.tsx
- src/components/ImportDialog.test.ts
- src/components/LinkHoverCard.test.ts
- src/components/LinuxLocalControl.tsx
- src/components/SidebarProfileMenu.test.ts
- src/components/TemplateCard.test.ts
- src/components/bot-settings/ToolSelectionCard.tsx
- src/components/keys/VpsServersPanel.tsx
- src/components/publish-template.dom.test.ts
- src/lib/app-links.ts
- src/lib/bot-sandbox.test.ts
- src/lib/bot-sandbox.ts
- src/lib/browser-stream-client.ts
- src/lib/github-refs.test.ts
- src/locales/de.json
- src/locales/en.json
- src/locales/es.json
- src/locales/fa.json
- src/locales/fr.json
- src/locales/hi.json
- src/locales/id.json
- src/locales/it.json
- src/locales/ja.json
- src/locales/ko.json
- src/locales/pl.json
- src/locales/pt-br.json
- src/locales/ru.json
- src/locales/th.json
- src/locales/tr.json
- src/locales/uk.json
- src/locales/vi.json
- src/locales/zh-tw.json
- src/locales/zh.json

## Upstream services to configure or disable

Hosts the renamed code still points at that we don't own or run yet. Each one needs a real
endpoint of ours, a disable switch, or an explicit decision to leave the dependent feature off.

### vietduo.vn (DNS we don't control)

- `accounts.vietduo.vn` — auth/control-plane origin: `server/cloud-clock.ts:21`,
  `electron/companion-account-service.mjs:53`,
  `cloudflare/control-plane/wrangler.jsonc:11` (route) and `:16` (`BETTER_AUTH_URL`),
  `deploy/install.sh:412`
- `cloud.vietduo.vn` — Cloud dashboard/API origin: `server/devs-report-send.ts:12`,
  `electron/cloud-account.mjs:11`, `src/lib/app-links.ts:15`, `src/lib/whats-new.ts:21`,
  `deploy/install.sh:25`, `connector/install.sh:5,11,12`, `deploy/fly/fly.toml:18`
  (example `VIETDUO_CLOUD_ADMIN_URL` value)
- `relay1.vietduo.vn` — phone/webhook relay: `server/cloud-clock.ts:21`
- `admin.vietduo.vn` — org admin console: `src/components/OrganizationSettings.tsx:9`,
  `src/lib/onboarding.ts:138`
- `www.vietduo.vn` — marketing/pricing page: `src/lib/app-links.ts:12`
- `docs.vietduo.vn` — hosted docs site: `src/lib/app-links.ts:6,7,9`
- `mcp.vietduo.vn`, `composio.vietduo.vn` — managed Composio MCP broker endpoints:
  `electron/managed-composio.mjs:4,6`; webhook target
  `cloudflare/composio-broker/README.md:176`; MCP endpoint
  `cloudflare/composio-broker/src/index.ts:929`

### Cloudflare Workers / accounts (upstream's account)

- `cloudflare/control-plane/wrangler.jsonc:5` — `account_id: 0c92969a82eb9e173b013a7e7a02333d`,
  `zone_id: bae08399bb6f96eb7266c65ac0057eee`, worker name `vietduo-control-plane`, route
  `accounts.vietduo.vn` (line 11) — a real Cloudflare account/zone ID belonging to upstream.
- `cloudflare/composio-broker/wrangler.jsonc:3` — worker `vietduo-composio` (its
  `COMPOSIO_API_BASE`/`COMPOSIO_TOOLKIT_BASE`, lines 9–10, point at Composio's own
  `backend.composio.dev` API, which is fine as-is; it's the worker's deployment target
  and D1 database, lines 14–19, that are upstream's).
- `vietduo.app` is a temporary second domain (was `mausbot.si` upstream) — replace with the real second zone or drop multi-account.

### Fly.io machines (upstream's Fly org)

- `vd-cloud-staging.fly.dev` — Cloud staging control endpoint: `server/devs-report-send.ts:13`,
  `electron/cloud-account.mjs:13`, `src/lib/whats-new.ts:21`
- `vd-u-*.fly.dev` / `vd-t-*.fly.dev` / `vd-c-*.fly.dev` — per-customer Cloud Pro home machine
  naming convention (not literal hosts): `deploy/fly/fly.toml:24` (`{{FLY_APP}}.fly.dev`),
  example addresses in `electron/cloud-send-sides.mjs:5` and
  `electron/fixtures/home-window-world.mjs:5,6,8`

### Update feed / release hosting

- `raw.githubusercontent.com/vntuananhbui/vietduo/channels/stable.json` — update channel
  manifest: `server/update-check.ts:7`, `deploy/update.sh:42`, `deploy/update-npm.sh:10`,
  `deploy/podman/install.sh:25`, `deploy/e2e/update-npm.sh:74` (the org/repo already matches
  ours, but no channel file has actually been published there yet)
- `raw.githubusercontent.com/vntuananhbui/vietduo/main/server/model-manifest/model-manifest.json`
  — model manifest auto-update: `server/model-manifest/manifest.ts:15`
- `raw.githubusercontent.com/vntuananhbui/vietduo/main/...` — announcements feed and thread-rows
  switch (`docs/announcements.md`), thread-rows flag (`server/thread-rows/flag.ts:19`), and the
  team/playbook library defaults (`server/team-library.ts:7,8`); install script source
  (`deploy/install.sh:5,26`)

### Container images

- `ghcr.io/vntuananhbui/vietduo`, `ghcr.io/vntuananhbui/vietduo-connector`,
  `ghcr.io/vntuananhbui/vietduo-cloud-home` — server/connector/cloud-home images referenced
  throughout deploy and connector scripts, e.g. `connector/Dockerfile:1`,
  `connector/src/images.ts:19,20`, `compose.yaml:11`, `deploy/docker-compose.yml:24`,
  `deploy/.env.example:25` — none of these images have been published under this org yet.

### Analytics

- PostHog: the ingest endpoint `https://us.i.posthog.com/i/v0/e/` is hard-coded in
  `server/daily-checkin.ts:17` and `electron/launch-analytics.mjs:11`; the project key is read
  from `VIETDUO_POSTHOG_KEY` (`server/daily-checkin.ts:16`, `electron/launch-analytics.mjs:10`)
  and `VITE_POSTHOG_KEY` (`src/lib/analytics.ts:8`). Both are unset by default, so nothing is
  sent today — but there is no project key of ours to put there if telemetry is ever turned on.

Decide, per category above: point DNS, the Cloudflare Workers, and the Fly apps at
infrastructure we actually run, or feature-flag/disable the dependent feature (Cloud Pro,
the managed Composio MCP broker, the hosted update/model-manifest feed, telemetry) for this fork.
