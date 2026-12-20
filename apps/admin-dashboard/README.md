# Admin dashboard

An internal page for VietDuo admins. Phase 1 shows only numbers that need no data from users' machines:

- Downloads per release and per operating system (GitHub Releases).
- Pull requests, commits, builds and tags (Azure DevOps).
- How many upstream commits are not yet synced into VietDuo (from this repository's `upstream` remote).

User data (the collection server, finished tasks, tokens, cost, minutes used) is a later phase.

It is a standalone folder: no dependencies, not part of the pnpm workspace, and not shipped with the app.

## Run

Node 20 or newer. Nothing to install. From this folder:

```sh
# Azure DevOps: either an Entra token from the signed-in Azure CLI...
export AZDO_TOKEN=$(az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv)
# ...or a read-only PAT (Code Read, Build Read)
# export AZDO_PAT=...
export GITHUB_TOKEN=...          # optional, avoids GitHub's 60 requests per hour limit
git -C ../.. fetch upstream      # so the upstream lag is current
npm run collect                  # writes public/data.json
npm run serve                    # opens http://localhost:4300
```

Other variables: `VIETDUO_REPO_PATH` (default: this repository's root), `GITHUB_REPO` (`vntuananhbui/vietduo`),
`AZDO_ORG` (`casanos`), `AZDO_PROJECT` (`qaci-duo`), `AZDO_REPO` (`vietduo`), `UPSTREAM_REF` (`upstream/main`),
`LOOKBACK_DAYS` (`90`), `DOWNLOADS_HISTORY_PATH` (`data/downloads-history.json` in this folder).

If a source is missing, the page still loads and says at the top what is missing.

## Hosting

`public/` is the whole site: `index.html`, the generated `data.json`, `_headers` (noindex, no framing, no caching) and
`robots.txt`. It can be dropped on any static host (Netlify, Azure Static Web Apps). `data.json` holds contributor
names and PR titles, so put the site behind a login or a password, not on an open URL.

## Notes

- GitHub only reports cumulative download counts. The history file (`DOWNLOADS_HISTORY_PATH`, default
  `data/downloads-history.json`) keeps one snapshot a day to work out daily downloads, so run `collect` at least once a
  day and keep this file between runs. It is ignored by git: it belongs to the one machine that runs the daily collect,
  which can point `DOWNLOADS_HISTORY_PATH` outside the checkout so a pull or a clean never touches it.
- Never commit a token. `public/data.json` is ignored.
- The upstream sync leaves this folder alone (`scripts/upstream/excluded-paths.txt`).
