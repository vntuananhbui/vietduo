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

## Phát hành bản mới: luôn cập nhật Thông báo (Announcements)

Mỗi bản phát hành lên `releases` (1.0.1, 1.0.2, ...) **phải** cập nhật trang Thông báo trong app
(menu hồ sơ → Announcements / What's new). App đọc danh sách này từ
[`announcements/releases.json`](announcements/releases.json), được đóng gói kèm mỗi bản build.

1. Viết ghi chú cho người dùng: `announcements/notes/vX.Y.Z.md`. Chỉ ghi **tính năng và sửa lỗi**
   người dùng thấy được; không nhắc nguồn code, đồng bộ hay đổi thương hiệu.
   Định dạng: mỗi nhóm là một tiêu đề `### ...`, mỗi dòng là `- **Tên ngắn:** mô tả.`
   Chỉ dùng **đậm** và `code`; không link, không HTML. Xem mẫu ở
   [`announcements/notes/v1.0.1.md`](announcements/notes/v1.0.1.md).
2. Thêm vào danh sách (ngày giờ mặc định là lúc chạy lệnh):

   ```sh
   node scripts/release-notes-feed.mjs X.Y.Z announcements/notes/vX.Y.Z.md
   node scripts/check-announcements.mjs   # phải in "announcements: valid"
   ```

   Lệnh check từ chối dòng có chữ như upstream, rebrand, fork. Danh sách giữ 20 bản mới nhất.
3. Commit `announcements/notes/vX.Y.Z.md` và `announcements/releases.json` **cùng commit nâng
   version**, trước khi build và gắn tag, để bản cài mới có ngay ghi chú của chính nó.

Ghi chú phát hành chi tiết cho đội phát triển vẫn để ở `docs/release-notes/`; file trong
`announcements/notes/` là bản rút gọn cho người dùng. Chi tiết cơ chế: [docs/announcements.md](docs/announcements.md).

## License

[Apache License 2.0](LICENSE), fork of OpenMausBot — see [NOTICE](NOTICE) for the upstream
notice and third-party attributions, and [LICENSING.md](LICENSING.md) for contribution terms.
