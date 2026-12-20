# VietDuo agent notes

Before claiming a server or conversation change works, follow
[`docs/verification/README.md`](docs/verification/README.md). Always launch an
isolated fixture; never verify mutations against the user's live app or data.

UI changes follow [`DESIGN.md`](DESIGN.md).

## Working on VietDuo

[`CONTRIBUTING.md`](CONTRIBUTING.md) is the agreement every change follows.
The parts an agent misses most often:

- Branch from the latest `dev` as `feature/<work item>-<slug>` or
  `fix/<work item>-<slug>`; pull requests go to `dev` on Azure DevOps, never
  to `releases`.
- Add one release note fragment in `changes/` (format in
  [`changes/README.md`](changes/README.md)): one line in Vietnamese, from the
  user's side, no file names, PR numbers or upstream names.
- Never add the upstream project's name or its short forms, and never bring
  upstream commits or authors into the history. Upstream changes come only
  through `scripts/upstream/`.
- Features that are not ready, or that VietDuo does not use, go behind a flag
  that is off by default.
- `apps/admin-dashboard/` is the internal admin dashboard (static page +
  `collect.mjs`), not the app: not part of the pnpm workspace, excluded from
  the upstream sync, and it reads a read-only Azure DevOps token
  (`AZDO_TOKEN` or `AZDO_PAT`) from the environment only, never committed.
- Before you say a change is done, run
  `pnpm typecheck && pnpm lint && pnpm test && pnpm check:vietduo` and fill in
  "How it was tested" and "Evidence" in the pull request with what you ran and
  what you saw. A bug fix brings a test that fails without it.

## Comments

Write a comment only for what the code cannot say:

- a license or attribution notice;
- a fact forced by something outside this code (a vendor, CLI, OS, browser,
  Electron or protocol behaviour), with its version when it has one;
- the doc comment of a public contract: the wire types in `shared/`, the
  driver interface, the preload bridge, `config.json` fields people edit;
- a link to an upstream issue;
- a security invariant or a known open risk.

Do not narrate what the next line does, restate a name, record history ("used
to", "no longer", PR or issue numbers, plan or slice names: git has it), point
at other files, draw banners or leave commented-out code. When our own code
needs a paragraph to explain a surprise, change the code instead: a better
name, a type, an extracted function, one shared helper. A rule ("never X",
"must match Y") belongs in a type, a test or a lint rule. Never suppress a lint
rule that guards correctness; fix the code.

More specific `AGENTS.md` files override this note within their directories.
