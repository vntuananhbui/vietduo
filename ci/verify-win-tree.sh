#!/usr/bin/env bash
# Checks the unpacked Windows tree that the NSIS installer carries, then starts the packaged server where no
# node_modules exists. Run from the repository root after `pnpm package:win`.
set -uo pipefail

res=release/win-unpacked/resources
exe=release/win-unpacked/VietDuo.exe
fail=0
err() { echo "##vso[task.logissue type=error]$1"; fail=1; }

[ -f "$res/server/index.js" ] || err "missing $res/server/index.js"
[ -f "$res/server/desktop-entry.mjs" ] || err "missing $res/server/desktop-entry.mjs"
for entry in boot.mjs main-compile-cache.mjs main.mjs; do
  ELECTRON_RUN_AS_NODE=1 "$exe" --check "$res/app.asar/electron/$entry" || err "app.asar/electron/$entry is missing or does not parse"
done
main=$(ELECTRON_RUN_AS_NODE=1 "$exe" -p "require(require('path').resolve(process.argv[1])).main" "$res/app.asar/package.json")
[ "$main" = "electron/boot.mjs" ] || err "app.asar package.json main is '$main'"
[ -f "$res/ui/index.html" ] || err "missing $res/ui/index.html"
[ -f "$res/cloudflared/cloudflared.exe" ] || err "missing $res/cloudflared/cloudflared.exe"
[ -f "$res/licenses/cloudflared-LICENSE.txt" ] || err "missing cloudflared Apache 2.0 license"
[ -f "$res/licenses/cloudflared-README.md" ] || err "missing cloudflared release provenance"
if [ -f "$res/cloudflared/cloudflared.exe" ]; then
  expected=$(node --input-type=module -e "import { CLOUDFLARED_ASSETS } from './scripts/prepare-cloudflared.mjs'; console.log(Object.values(CLOUDFLARED_ASSETS).find((asset) => asset.name === 'cloudflared-windows-amd64.exe').binarySha256)")
  actual=$(sha256sum "$res/cloudflared/cloudflared.exe" | cut -d' ' -f1)
  [ "$actual" = "$expected" ] || err "packaged cloudflared hash is $actual"
fi
if [ -f "$res/app-update.yml" ]; then
  # electron-updater rejects every update of an unsigned build that names a publisher.
  if grep -q "publisherName" "$res/app-update.yml"; then err "app-update.yml carries publisherName on an unsigned build"; fi
  echo "--- app-update.yml ---"; cat "$res/app-update.yml"
else
  err "missing $res/app-update.yml"
fi
[ "$fail" = 0 ] || exit 1

smoke_home="$AGENT_TEMPDIRECTORY/vd-smoke"
HOME="$smoke_home" USERPROFILE="$smoke_home" VIETDUO_PORT=21987 node "$res/server/index.js" > "$AGENT_TEMPDIRECTORY/server.log" 2>&1 &
pid=$!
for _ in $(seq 1 90); do
  if curl -fsS --max-time 2 http://127.0.0.1:21987/api/health >/dev/null 2>&1; then
    echo "packaged server answered /api/health"
    kill $pid 2>/dev/null || true
    exit 0
  fi
  kill -0 $pid 2>/dev/null || break
  sleep 1
done
echo "##vso[task.logissue type=error]the packaged server never served /api/health"
cat "$AGENT_TEMPDIRECTORY/server.log" || true
kill $pid 2>/dev/null || true
exit 1
