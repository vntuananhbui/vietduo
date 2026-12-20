<!--
Release PR: dev -> releases. Only from dev, after `pnpm release:prepare` has
been merged into dev. Title: Release vX.Y.Z
-->

## Release vX.Y.Z

Release note: `docs/release-notes/vX.Y.Z.md`

<!-- Paste the release note here. -->

## Checklist

- [ ] `package.json` version is X.Y.Z and the release note file exists
- [ ] `changes/` holds only README.md (every fragment was gathered)
- [ ] `pnpm typecheck`, `pnpm lint` and `pnpm test` pass on dev
- [ ] The release note is short, in Vietnamese, and has no upstream names, PR numbers or commit ids
- [ ] After merge: tag the merge commit on `releases` with an annotated `vX.Y.Z`, push the tag, and update the Azure work items
