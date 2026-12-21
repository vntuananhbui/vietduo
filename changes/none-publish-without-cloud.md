---
type: fix
area: bot
work-item: none
user-facing: yes
data-format: no
flag: none
---
- Asking a bot to publish a page no longer ends with a request to sign in to a VietDuo account that can't be made: the bot publishes it on your own Netlify account instead, or makes a link only you can open.
- Settings → Your account no longer shows a VietDuo sign-in that did nothing.
- Sites a bot puts on your Netlify account always show in Published apps, including sites it deployed earlier without a record; a bot can add an existing site without making a new one.
- A desktop app a bot builds for you is installed and added to Desktop Apps without asking first; an earlier copy is kept aside so it can be restored.
