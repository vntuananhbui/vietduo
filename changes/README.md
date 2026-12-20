# Release note fragments

Every pull request into `dev` adds one file here. It is the source of the
release notes: `pnpm release:prepare` gathers every fragment into
`docs/release-notes/vX.Y.Z.md`, bumps the version and deletes the fragments it
used. A pull request without a fragment fails `pnpm check:vietduo`.

## The file

Name it `<work item>-<short-slug>.md`, for example `123-composer-translate.md`.
Use `none-<short-slug>.md` when the change has no work item.

```markdown
---
type: fix
area: chat
work-item: 123
user-facing: yes
data-format: no
flag: none
---
The composer no longer freezes when the browser auto-translates the page.
```

| Field | Values | Meaning |
| --- | --- | --- |
| `type` | `feature`, `fix`, `security`, `performance`, `internal` | The release-note section the line goes to. |
| `area` | one word: `chat`, `bot`, `desktop`, `server`, `cloud`, `sync`, `docs`, `build`, ... | Where the change lives. |
| `work-item` | the Azure Boards id, or `none` | The work item the PR links with `AB#<id>`. |
| `user-facing` | `yes`, `no` | `no` puts the line under the internal notes, whatever its `type`. |
| `data-format` | `yes`, `no` | `yes` when the change touches what is stored on disk (see CONTRIBUTING.md, "Changing how data is stored"). The release note then warns about it. |
| `flag` | `none`, or the feature flag's name | A change behind a flag that is off by default. |
| `release-note` (optional) | `yes` (default), `no` | `no` keeps the line out of the published release note entirely. The release still consumes the fragment. Use it only for changes that must not be announced; reviewers still read the line. Not allowed with `data-format: yes`: the backup warning must be published. |

## The text

- Write in English, from the user's point of view: what they see or can do
  now. One line per change; a fragment may hold several `- ` lines when one PR
  ships several visible changes.
- No file names, PR numbers, commit ids or names of people.
- No upstream project names or upstream PR numbers.
- A purely internal change still gets a fragment, with `user-facing: no`, so
  the release lists it under the internal notes. A change that must not appear
  in the note at all adds `release-note: no`.
