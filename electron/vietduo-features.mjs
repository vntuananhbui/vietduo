// VietDuo-only switches for features whose backend VietDuo does not run yet. Off until that backend exists; turning one on
// here and in src/lib/vietduo-features.ts (a test keeps the two equal) is the only change the app needs.

/** VietDuo Cloud (cloud., accounts., relay1., mcp., admin.vietduo.vn): Add a Cloud and plans, Teams, the account and
 * organization sign-in, cloud backups, and the phone app reaching this computer. Off: main neither offers nor calls them. */
export const CLOUD_FEATURES_ENABLED = false;

/** The one-time "Get VietDuo updates?" question. Off until VietDuo has a way to send those emails; the code stays. */
export const UPDATES_CONSENT_ENABLED = false;
