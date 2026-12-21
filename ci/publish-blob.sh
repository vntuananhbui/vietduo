#!/usr/bin/env bash
# Uploads the installers the build stage collected (one folder per platform under $1) to Azure Blob Storage.
# AZURE_STORAGE_ACCOUNT and AZURE_STORAGE_KEY come from the pipeline's secret variables; the key never reaches argv.
# Order matters: electron-updater reads latest*.yml and then downloads the file it names, so every installer is in
# place before any feed that points at it.
set -euo pipefail

workspace=$1
container=${VIETDUO_BLOB_CONTAINER:?}
version=$(node -p "require('./package.json').version")
stage=$(mktemp -d)
for platform in windows macos; do cp "$workspace/$platform"/* "$stage/"; done
ls -lh "$stage"

# Versioned blobs are cached as immutable for a year, so a version is published once. Re-running with the same
# package.json version (a fix, another branch) would swap their bytes under caches that keep the old ones, while the
# no-cache feeds announce the new sha512, and electron-updater would then fail the checksum.
published=$(az storage blob list --only-show-errors --container-name "$container" \
  --prefix "desktop/v$version/" --num-results 1 --query "length(@)" --output tsv)
if [ "${published:-0}" != "0" ]; then
  echo "##vso[task.logissue type=error]VietDuo $version is already published in $container/desktop/v$version/." \
    "Bump the version in package.json and run the pipeline again; published versions are never replaced." >&2
  exit 1
fi

upload() { # <destination prefix> <pattern> <cache-control> [--overwrite]
  az storage blob upload-batch --only-show-errors ${4:-} \
    --destination "$container" --destination-path "$1" --source "$stage" --pattern "$2" \
    --content-cache-control "$3"
}

# Versioned names never change once written (no --overwrite, so a blob that slipped in fails the run instead of
# being replaced); only the stable installer names and the feeds are replaced every release.
upload "desktop/v$version" "*" "public, max-age=31536000, immutable"
upload "desktop/stable" "VietDuo-$version-*" "public, max-age=31536000, immutable"
for name in VietDuo-setup.exe VietDuo-arm64.dmg VietDuo-x64.dmg; do
  upload "desktop/stable" "$name" "no-cache" --overwrite
done
upload "desktop/stable" "latest*.yml" "no-cache" --overwrite

echo "Uploaded VietDuo $version to $AZURE_STORAGE_ACCOUNT/$container/desktop/{v$version,stable}/"
