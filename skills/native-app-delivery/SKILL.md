---
name: native-app-delivery
description: "Deliver a compiled, native app (a macOS/Windows/Linux executable, installer or .dmg/.exe/.AppImage) that needs real OS access show_html's sandbox refuses: running another program, writing files outside its own page, native dependencies like yt-dlp or FFmpeg. When the person wants it shareable by a link, or a persistent place to redownload it, publish a short intro page for it alongside the file. Use when the person asks for a desktop tool, CLI wrapper or utility that must run outside the browser sandbox."
---

# Delivering a native app

`show_html` runs your page in a sandboxed frame: no shell, no other programs, no files outside what the page itself
declares. Most of what a person asks for — a tool, a game, a dashboard — fits there, and `show_html` (or
`publish_app`/`publish_page` for a link) is simpler for it: use the `data-dashboards` skill's table to pick. Reach
for this skill only once you are sure the sandbox genuinely cannot do the job: real OS access
(`yt-dlp`/`FFmpeg`/another program; the file system outside the page; a background process).

## This is for sharing, not for the person's own copy

The person's own copy needs no question and no page: once it is built and checked, install it yourself on their
computer (Applications on a Mac; move an earlier copy aside, such as `<name> (previous).app`, so it can be restored),
open it once to see it starts, and call `register_desktop_app` so it shows in Desktop Apps. Say in your reply that you
did, and where the earlier copy is. Reach for this skill only when they also want to **give the link to someone else**, or want a persistent
page to come back to and redownload the file later (a file dropped only in chat is easy to lose, and a native binary
has no page of its own in VietDuo the way a `show_html` app does). Publish a short **intro page** with `publish_page`
or, when the app file itself is too big for that (see below), alongside it in the same `publish_app`/Netlify project.
That page is what shows up in Published apps — the app itself, already on their computer, does not need to.

The intro page is a plain `show_html`-style static page with:

- The app's name and a one-line description.
- A square icon or small logo for it (draw one if you have image generation; otherwise a plain coloured mark with
  the app's initial reads better than nothing — never ship with no icon at all).
- Version, and exactly what you tested and did not (a real HTTP-served file is not the same as the actual service
  the person will point it at; say so plainly, the way `server.reports` already does for other unfinished work).
- Whether it is signed and notarized. When it is not, say so and give the exact steps for that OS (macOS: right-click
  the app → Open → Open; if that still refuses, Terminal: `xattr -cr "/Applications/<name>.app"`).
- A download button for the real file.

## Where the file and the page go

| App file | Where |
|---|---|
| 5 MB or less, and you can publish the page the same way | `publish_page` with the app file linked from it (its own `path`, up to 5 MB) |
| Bigger (most compiled apps: tens to hundreds of MB) | One `publish_app`/Netlify project (`publish-to-netlify` skill) holding both `index.html` and the app file; the download button is a plain link to the file's own path in that project |

Follow `publish-to-netlify`'s own rules for the project: included hosting first when you have `publish_app` and the
file fits its limits, otherwise the person's own Netlify account. A project folder's total size and per-file limits
are exactly as that skill states; check them with `check_app_hosting` before promising a link.

## Before you publish

Same rule as every other publish: say what you built, that the link will be public, and get a yes first — never
publish a native app's intro page (or the file itself) without asking.
