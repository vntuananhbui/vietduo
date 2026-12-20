<!--
Read CONTRIBUTING.md first. One concern per PR, into dev, squash merge.
Title: AB#<work item> <type>: <short summary>
type = feat | fix | perf | security | docs | chore | sync
-->

## Summary

<!-- 1-3 sentences: what changes and for whom. -->

## Why

Work item: AB#

## Release note

- [ ] Added `changes/<work item>-<slug>.md` (see changes/README.md)

<!-- Paste the fragment's line(s) here so reviewers see them without opening the diff. -->

## Risk and rollback

<!--
Does it change stored data (N writes, N-1 reads)? Is it behind a flag?
Which platforms can it affect (macOS, Windows, Linux)? How do we undo it?
-->

## How it was tested

<!-- Commands run and their result; steps clicked through; OS and machine. -->

## Evidence

<!--
UI: before/after screenshots in Midnight and Daylight (`pnpm shots`), video for anything animated.
Server or conversation: the verification recipe from docs/verification/ and its output.
Bug fix: the test that failed before the fix and passes after it.
-->

## Checklist

- [ ] `pnpm typecheck`, `pnpm lint` and `pnpm test` pass
- [ ] `pnpm check:vietduo` passes (fragment, branch name, brand words)
- [ ] New server behavior has a test; UI follows DESIGN.md
- [ ] No upstream brand words, upstream commits or upstream authors
- [ ] No secrets in logs, responses, events or argv
- [ ] No `dist-server/` edits, no lockfile churn beyond a real dependency change
