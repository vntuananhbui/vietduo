// VietDuo-only switches, the page's copy of electron/vietduo-features.mjs (vietduo-features.test.ts keeps the two equal).
// The page keeps its own copy so it adds no import across the src -> electron boundary.

/** VietDuo Cloud: Add a Cloud and plans, Get a team, Connect your phone and the Cloud notices. Off until VietDuo runs a Cloud. */
export const CLOUD_FEATURES_ENABLED = false;

/** The one-time "Get VietDuo updates?" question. Off until VietDuo has a way to send those emails. */
export const UPDATES_CONSENT_ENABLED = false;

/** Move from Grok Bot: its popup, its Settings row, its Announcements entry and its place in bots' Settings directions.
 * Page-only (the desktop app has no part in it), so electron/vietduo-features.mjs has no copy. Off: VietDuo does not offer
 * it; the code stays so upstream syncs merge cleanly. VietDuo MCP (Import & export → MCP) is a separate row and stays. */
export const GROK_MOVE_ENABLED = false;
