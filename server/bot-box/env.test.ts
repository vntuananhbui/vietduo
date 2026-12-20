import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { BOX_ENV_NAMES, BOX_ENV_NEVER, BOX_ENV_VIETDUO_NAMES, BOX_ENV_VIETDUO_PREFIXES, boxEnvironment, boxEnvironmentAllows, instanceEnvNames, spawnAllowEnv } from "./env.ts";

/** Every other `VIETDUO_` name the server's code knows: decided to stay on the server, never in a bot's environment. A name
 * ending in `_` is a family (`VIETDUO_CLOUD_*`). */
const SERVER_ONLY_OMB: ReadonlySet<string> = new Set([
  // A slow server's saved answers live in the server's data folder, which a box does not show: a boxed bot's proxies
  // wait for their servers as before (mcp-list-front.ts).
  "VIETDUO_MCP_LIST_CACHE", "VIETDUO_MCP_LIST_WAIT_MS",
  // The workspace bot limit, read once by the server at start (server/bot-limit.ts).
  "VIETDUO_MAX_WORKSPACE_BOTS",
  // The origin the embedded platform's admin route may arrive on, read by the server only (server/bot-api-host.ts).
  "VIETDUO_PLATFORM_ADMIN_ORIGIN",
  // The Slack worker's relay token, read once by the server at start and removed from its environment (server/index.ts).
  "VIETDUO_SLACK_RELAY_TOKEN",
  // Point and ask's development switches, read by the desktop app only.
  "VIETDUO_POINT_DEV_INPUT", "VIETDUO_POINT_SIMULATED", "VIETDUO_POINT_VOICE_FILE",
  "VIETDUO_COMPOSIO_WEB", "VIETDUO_ACP_LIMIT_QUIET_MS", "VIETDUO_ACP_NO_SIGNS_STOP_MS", "VIETDUO_ACP_PLAN_LINES", "VIETDUO_ACP_QUIET_NOTICE_MS",
  "VIETDUO_ACP_QUIET_TICK_MS", "VIETDUO_TASK_WORKSPACE_RETENTION", "VIETDUO_CONVERSATION_FOLDER_CLEANUP", "VIETDUO_ORPHAN_SWEEP", "VIETDUO_ORPHAN_SWEEP_MAX_SHARE", "VIETDUO_IDLE_RECLAIM", "VIETDUO_CLOUD_TURN_CAP", "VIETDUO_ACP_SESSION_IDLE_", "VIETDUO_ACP_SHARED_RECYCLE_MS", "VIETDUO_ADMIN_", "VIETDUO_ADMIN_MEMBERSHIP",
  "VIETDUO_ADMIN_URL", "VIETDUO_ADMIN_WORKSPACE", "VIETDUO_AGENT_BROWSER_PATH", "VIETDUO_AGY_RUNTIMES", "VIETDUO_AGY_STOP", "VIETDUO_AI_CHECKS", "VIETDUO_ANTHROPIC_API_KEY", "VIETDUO_ANTIGRAVITY_NATIVE_CLI",
  "VIETDUO_ANTHROPIC_API_URL", "VIETDUO_APP_VERSION", "VIETDUO_GROK_BUILD_DIR", "VIETDUO_GROK_BUILD_TEST_SDK", "VIETDUO_ATTACHMENTS_MAX_BYTES", "VIETDUO_AZURE_OPENAI_LIVE_DEPLOYMENT",
  "VIETDUO_AZURE_OPENAI_LIVE_ENDPOINT", "VIETDUO_BACKGROUND_TEXT_MAX", "VIETDUO_BENCH", "VIETDUO_BOAT_API", "VIETDUO_BOAT_SIGN_IN", "VIETDUO_MCP_SIGN_IN_KEY", "VIETDUO_CLOUD_FOCUS_WAKE", "VIETDUO_ENGINE_PRESTART", "VIETDUO_BOTS_FULL_SAVE", "VIETDUO_BOTS_SAVE_CHECK", "VIETDUO_THREAD_ROWS", "VIETDUO_THREAD_ROWS_CHECK", "VIETDUO_REGISTRY_RECOVERY", "VIETDUO_BOT_BOX", "VIETDUO_BOX_SELF_CHECK_MUTATE", "VIETDUO_SERVER_IMAGE", "VIETDUO_BOT_MEMORY_MAX_MB", "VIETDUO_BOX_CANARY", "VIETDUO_BRAND_FILE",
  "VIETDUO_BROWSER_CGROUP", "VIETDUO_BROWSER_CONNECTION", "VIETDUO_BROWSER_HOLD_IDLE_MS", "VIETDUO_BROWSER_IDLE_HANDOVER_MS", "VIETDUO_BROWSER_LANG", "VIETDUO_BROWSER_LEGACY_SHELL", "VIETDUO_HOST_LOCALE",
  "VIETDUO_BROWSER_MAX_RUNNING", "VIETDUO_BROWSER_MEMORY_MAX", "VIETDUO_BROWSER_SANDBOX", "VIETDUO_BROWSER_SCREEN", "VIETDUO_BROWSER_TIMEZONE", "VIETDUO_BROWSER_TIMING",
  "VIETDUO_BUG_REPORT_URL", "VIETDUO_CACHE_CAP_APP", "VIETDUO_CACHE_CAP_TOOLS", "VIETDUO_CACHE_ROOT", "VIETDUO_CACHE_SWEEP", "VIETDUO_CADDY_PATH", "VIETDUO_CARTESIA_API_KEY", "VIETDUO_CHECKPOINT_GIT_MAX", "VIETDUO_CHROME_PATH", "VIETDUO_CLAUDE_AUTOCOMPACT",
  "VIETDUO_CLAUDE_INHERIT_USER_CONFIG", "VIETDUO_CLAUDE_SESSION_IDLE_", "VIETDUO_CLAUDE_USER_HOOKS", "VIETDUO_CLI_OWNER_STDIN", "VIETDUO_CLI_PREFIX", "VIETDUO_CLINE_PROVIDER",
  "VIETDUO_CLOUDFLARED_PATH", "VIETDUO_CLOUD_", "VIETDUO_CLOUD_ADMIN_URL", "VIETDUO_CLOUD_AI_TOKEN", "VIETDUO_CLOUD_AI_URL",
  "VIETDUO_CLOUD_BOAT_TOKEN", "VIETDUO_CLOUD_BOAT_URL", "VIETDUO_CLOUD_BROWSER", "VIETDUO_CLOUD_BROWSER_RUNNER", "VIETDUO_CLOUD_BOOTSTRAP_SECRET", "VIETDUO_CLOUD_CAPS_DROPPED",
  "VIETDUO_CLOUD_CLIENT_IP_HEADER", "VIETDUO_CLOUD_COMPUTER_AUTO_REPLACE", "VIETDUO_CLOUD_COMPUTER_DEAD_CONFIRM_MS", "VIETDUO_CLOUD_COMPUTER_IDLE_MS", "VIETDUO_CLOUD_COMPUTER_START_BUDGET_MS",
  "VIETDUO_CLOUD_CONNECTED_APPS_GRANT", "VIETDUO_CLOUD_DECIDER_TOKEN", "VIETDUO_CLOUD_DECIDER_URL", "VIETDUO_CLOUD_EDGE_ACME_EMAIL",
  "VIETDUO_CLOUD_EDGE_ACME_FALLBACK_ONLY", "VIETDUO_CLOUD_EDGE_BIN", "VIETDUO_CLOUD_EDGE_CERT_ISSUERS",
  "VIETDUO_CLOUD_EDGE_CLIENT_IP_HEADER", "VIETDUO_CLOUD_EDGE_CONFIG", "VIETDUO_CLOUD_EDGE_HOLD", "VIETDUO_CLOUD_EDGE_STORAGE",
  "VIETDUO_CLOUD_EDGE_TLS", "VIETDUO_CLOUD_EDGE_TRUSTED_PROXIES", "VIETDUO_CLOUD_EXPORT_ONLY", "VIETDUO_CLOUD_HARDEN", "VIETDUO_CLOUD_HOSTING_TOKEN", "VIETDUO_CLOUD_HOSTING_URL",
  "VIETDUO_CLOUD_HOME", "VIETDUO_CLOUD_IMAGE", "VIETDUO_CLOUD_LEGACY_ORIGINS", "VIETDUO_CLOUD_MACHINE_ID", "VIETDUO_CLOUD_MOVES",
  "VIETDUO_CLOUD_PUBLIC_HOST", "VIETDUO_CLOUD_ROLE", "VIETDUO_CLOUD_SECRETS_FD", "VIETDUO_CLOUD_CLOCK_FD", "VIETDUO_CLOUD_STAGING",
  "VIETDUO_CLOUD_STOPPED_HOLD_DAYS", "VIETDUO_CLOUD_TEAM_ID", "VIETDUO_CLOUD_TEAM_LANGUAGE", "VIETDUO_CLOUD_TEAM_NAME",
  "VIETDUO_CLOUD_TRUSTED_PROXIES", "VIETDUO_CLOUD_TUNNEL_BIN", "VIETDUO_CLOUD_TUNNEL_TOKEN", "VIETDUO_CLOUD_VOICE_TOKEN",
  "VIETDUO_CLOUD_VOICE_URL", "VIETDUO_CLOUD_X_TOKEN", "VIETDUO_CLOUD_X_URL", "VIETDUO_CODEX_LAUNCH_SLOTS", "VIETDUO_CODEX_SESSION_IDLE_", "VIETDUO_CODEX_SESSION_KEEP", "VIETDUO_COMPANION_DIR", "VIETDUO_PI_SESSION_KEEP",
  "VIETDUO_COMPANION_HOSTED_URL", "VIETDUO_COMPANION_INTERNAL_ORIGIN", "VIETDUO_COMPANION_PORT", "VIETDUO_COMPANION_ROUTES",
  "VIETDUO_COMPANION_TAILNET_NAME", "VIETDUO_COMPOSIO_API", "VIETDUO_COMPOSIO_BROKER", "VIETDUO_COMPOSIO_BROKER_TOKEN",
  "VIETDUO_COMPOSIO_BROKER_URL", "VIETDUO_COMPOSIO_TOOLKITS_API", "VIETDUO_COMPOSIO_WEB", "VIETDUO_COMPUTER_CALL_ACT_WITHIN_MS",
  "VIETDUO_COMPUTER_CALL_WAIT_MS", "VIETDUO_COMPUTER_WAIT_MAX_MS", "VIETDUO_CONTROL_PLANE_URL", "VIETDUO_CONTROL_PORT",
  "VIETDUO_CREDENTIAL_STORE", "VIETDUO_CUSTOM_DECIDER_KEY", "VIETDUO_CUSTOM_IMAGE_KEY", "VIETDUO_CUSTOM_LIVE_ENDPOINT", "VIETDUO_CUSTOM_LIVE_MODEL", "VIETDUO_DATA_DIR", "VIETDUO_DECISION_RETENTION_DAYS",
  "VIETDUO_DEEPSEEK_API_KEY", "VIETDUO_DEEPSEEK_SPEECH_API", "VIETDUO_DESKTOP_LAUNCH_ID", "VIETDUO_DESKTOP_PARENT", "VIETDUO_DEVS_STATUS_MS",
  "VIETDUO_CLAUDE_SIGN_IN", "VIETDUO_DEV_TRUST_LOCAL_BROWSER", "VIETDUO_DISABLE_ANNOUNCEMENTS", "VIETDUO_UPGRADE_PROMPTS", "VIETDUO_DISABLE_MODEL_CATALOG_FETCH", "VIETDUO_DISABLE_MODEL_MANIFEST_FETCH", "VIETDUO_DUCKDB_DIR", "VIETDUO_DUCKDB_MAX_TEMP_SIZE",
  "VIETDUO_DUCKDB_MEMORY_LIMIT", "VIETDUO_ELEVENLABS_API", "VIETDUO_ENGINE_SESSION_SWEEP", "VIETDUO_ENGINE_TAG", "VIETDUO_ENTERPRISE_DIR",
  "VIETDUO_ENVIRONMENT_LABEL", "VIETDUO_EOF", "VIETDUO_EXTENSION_IDS", "VIETDUO_EVENT_LOG_BATCH_LINES", "VIETDUO_EVENT_LOG_DRAIN_THREADS", "VIETDUO_EVENT_LOG_QUEUE_BYTES", "VIETDUO_EVENT_LOG_QUEUE_EVENTS",
  "VIETDUO_FIRST_REPLY_NOTICE_MS", "VIETDUO_FISH_AUDIO_API", "VIETDUO_FISH_AUDIO_API_KEY", "VIETDUO_FISH_LIVE_AGENT_ID", "VIETDUO_FISH_LIVE_URL", "VIETDUO_FLEET_SOCKET", "VIETDUO_GATE_",
  "VIETDUO_GEMINI_API_KEY", "VIETDUO_GEMINI_IMAGE_KEY", "VIETDUO_HINDSIGHT_API_KEY", "VIETDUO_HINDSIGHT_API_URL", "VIETDUO_GEMINI_LIVE_MODEL", "VIETDUO_GEMINI_LIVE_URL", "VIETDUO_GEMINI_TTS_API", "VIETDUO_GOAL_WAIT_MAX_MS",
  "VIETDUO_GREENFERENCE_API_KEY", "VIETDUO_GROQ_API_KEY", "VIETDUO_HANDOFF_DECIDE_WAIT_MS", "VIETDUO_HANDOFF_MAX_FAILURES", "VIETDUO_HANDOFF_MAX_TURNS", "VIETDUO_HELPER_INSTANCE", "VIETDUO_HELPER_MODEL", "VIETDUO_HOOKS", "VIETDUO_HOOK_",
  "VIETDUO_HOSTED_", "VIETDUO_HOSTED_MODELS", "VIETDUO_HOSTED_MODEL_TOKEN", "VIETDUO_HOSTED_MODEL_URL", "VIETDUO_IDLE_ENGINES_MAX", "VIETDUO_IMAGE", "VIETDUO_IMAGE_ENGINES", "VIETDUO_INSTALLED_BY", "VIETDUO_INSTALLATION_CREDENTIAL",
  "VIETDUO_JEV_API_KEY", "VIETDUO_LAN", "VIETDUO_LAUNCHER_PATH", "VIETDUO_LAUNCHER_SOURCE", "VIETDUO_LICENSE_KEY", "VIETDUO_LINUX_GPU", "VIETDUO_LIVE_PROVIDER", "VIETDUO_LOCAL_VM_UPDATE_WAIT_MS", "VIETDUO_LOCAL_VM_PATH_MAP",
  "VIETDUO_LOOPBACK_TRUST", "VIETDUO_LOOP_GUARD", "VIETDUO_LOOP_GUARD_STOP_AT", "VIETDUO_LOOP_GUARD_UNATTENDED_STOP_AT", "VIETDUO_META_API_KEY", "VIETDUO_MINIMAX_API_KEY", "VIETDUO_MODELGO_API_KEY", "VIETDUO_NETLIFY_API_URL", "VIETDUO_OPENAI_API_KEY",
  "VIETDUO_OPENAI_IMAGE_KEY", "VIETDUO_OPENAI_LIVE_KEY", "VIETDUO_OPENAI_LIVE_URL", "VIETDUO_OPENROUTER_API_KEY",
  "VIETDUO_OPENROUTER_DECIDER_KEY", "VIETDUO_OWN_MCP_HTTP", "VIETDUO_SESSION_TOOL_BUDGET", "VIETDUO_PERSON_FIRST_MS", "VIETDUO_PHONE_PUSH", "VIETDUO_PHONE_RELAY", "VIETDUO_PHONE_RELAY_URL", "VIETDUO_PHONE_SECRET_PUBLIC_KEY", "VIETDUO_PODMAN_SERVICE", "VIETDUO_PORT", "VIETDUO_SERVES_TUNNEL", "VIETDUO_POSTIZ_API_KEY",
  "VIETDUO_POSTIZ_CLOUD_URL", "VIETDUO_PROCESS_ID", "VIETDUO_PUBLIC_IPV4", "VIETDUO_PUBLIC_URL", "VIETDUO_PUSH_CREDENTIAL", "VIETDUO_QUOTA_SWITCH",
  "VIETDUO_REPLAY_TOOL_HISTORY", "VIETDUO_ROOM_SESSIONS", "VIETDUO_SAFETY_FLOOR", "VIETDUO_SERVE_READY_TIMEOUT_MS", "VIETDUO_SERVER_COMPILE_CACHE", "VIETDUO_SERVER_NAME",
  "VIETDUO_SERVER_UPDATE_DIR",
  "VIETDUO_SESSION_IDLE_MIN_MS", "VIETDUO_SESSION_IDLE_MS", "VIETDUO_SESSION_MAX_DAYS", "VIETDUO_SESSION_TTL_DAYS",
  "VIETDUO_SHARED_WORKSPACE_FULL_ACCESS", "VIETDUO_SIGNIN_EMAILS", "VIETDUO_SIGNIN_MEMBER_EMAILS", "VIETDUO_SIGNIN_SMTP_FROM",
  "VIETDUO_SIGNIN_SMTP_URL", "VIETDUO_SKILLS_DIR", "VIETDUO_SMOKE_BUNDLED_CUA", "VIETDUO_SMOKE_CUA", "VIETDUO_SMOKE_KEEP_OPEN",
  "VIETDUO_SMOKE_TEST", "VIETDUO_SSE_HEARTBEAT_MS", "VIETDUO_STATIC_DIR", "VIETDUO_SYNC_ROOT", "VIETDUO_TAILNET_ADDRESSES", "VIETDUO_TAILNET_CUSTOM_DOMAIN", "VIETDUO_TAILNET_NAME", "VIETDUO_TAILNET_SERVED", "VIETDUO_TEAM_AWAY_WINDOW_MS", "VIETDUO_TOOL_RESULTS_SWEEP",
  "VIETDUO_TEAM_PRESENCE_GRACE_MS", "VIETDUO_TEST_APP_FILES_DISK", "VIETDUO_TEST_COOKIE_KEY", "VIETDUO_TEST_INTERNAL_CAPABILITY_KEY", "VIETDUO_TEST_LOOPBACK_CLOUD", "VIETDUO_TEST_ORG_LIBRARY_KEY",
  "VIETDUO_TEST_PLAN_USAGE_FILE", "VIETDUO_TEST_POST_TITLE_FAILS", "VIETDUO_TEST_TAILNET_STAND_IN", "VIETDUO_THREAD_CACHE_MB", "VIETDUO_THREAD_LOG_CAP", "VIETDUO_THREAD_LOG_CUT", "VIETDUO_THREAD_LOG_SWEEP", "VIETDUO_TOOL_STALL_MS", "VIETDUO_TREG_KEY", "VIETDUO_TREG_URL", "VIETDUO_TTS_DEFAULT_VOICE",
  "VIETDUO_TTS_KEY", "VIETDUO_TUNNEL_ORIGIN_PORT", "VIETDUO_TUNNEL_SOCKET", "VIETDUO_TURNS_MAX_RUNNING", "VIETDUO_TURN_STALL_MS", "VIETDUO_UNATTENDED_TURN_MAX_DENIALS", "VIETDUO_UNATTENDED_TURN_MAX_MS", "VIETDUO_UNATTENDED_TURN_MAX_REQUESTS", "VIETDUO_UNDER_IMAGE_INIT", "VIETDUO_UPDATE_CHANNEL", "VIETDUO_UPDATE_INSTALL",
  "VIETDUO_USAGE_CAP_DAILY_TOKENS", "VIETDUO_USAGE_CAP_DAILY_USD", "VIETDUO_USAGE_CAP_MONTHLY_TOKENS", "VIETDUO_USAGE_CAP_MONTHLY_USD",
  "VIETDUO_USAGE_CAP_STOPS", "VIETDUO_USAGE_DATA_OPTED_OUT", "VIETDUO_TELEMETRY", "VIETDUO_DAILY_CHECKIN", "VIETDUO_OFF_THE_GRID", "VIETDUO_USER_DATA", "VIETDUO_WARM_SUMMARY", "VIETDUO_WARM_SUMMARY_TIME_SCALE", "VIETDUO_BOARD_TIME_SCALE", "VIETDUO_WEBHOOK_PORT", "VIETDUO_WEBHOOK_PUBLIC_URL", "VIETDUO_WEBHOOK_SOCKET",
  "VIETDUO_WORKERS_AI_TOKEN", "VIETDUO_XAI_TTS_API",
  "VIETDUO_BURST_PART_MAX_RESTARTS", "VIETDUO_CHIEF_INCIDENT_TURNS_PER_HOUR", "VIETDUO_ROUTINE_FAILURES_BEFORE_SPACING", "VIETDUO_ROUTINE_FAILURE_SPACING_MAX_MS",
  "VIETDUO_ROUTINE_FAILURE_SPACING_MS", "VIETDUO_ROUTINE_GOAL_RUN_LIMIT_HOURS", "VIETDUO_ROUTINE_RESTART_STAGGER_MS", "VIETDUO_ROUTINE_RUN_LIMIT_HOURS",
  "VIETDUO_STARTUP_ROUTINE_GAP_MS",
  // The CLI's own session token and server address (server/headless/client.ts, scripts/mcp-server.ts): never read in a
  // box, and already refused by BOX_ENV_NEVER above whatever an operator sets.
  "VIETDUO_TOKEN", "VIETDUO_URL",
  // Not environment variables at all: plain exported identifiers the scan below cannot tell from one, because before the
  // rename they carried a different, unrelated prefix (MausBot's own `MAUSBOT_`, not `OMB_`) that this scan never
  // matched. Collapsing both onto `VIETDUO_` only means the scan now sees them; nothing reads them as an environment
  // variable, so they need no entry in BOX_ENV_VIETDUO_NAMES.
  "VIETDUO_PERSONA", "VIETDUO_APP_MAP", "VIETDUO_ROUTES", "VIETDUO_NEVER", "VIETDUO_LABEL",
  "VIETDUO_BROWSER_SYSTEM_PROMPT", "VIETDUO_TOOL_NAMES", "VIETDUO_TOOL_DEFINITIONS",
  // Real settings, but the desktop app's own (electron), never read inside a bot's box: before the rename these were
  // `OPENMAUSBOT_*`, a prefix this scan did not follow either.
  "VIETDUO_CUA_EMBEDDED", "VIETDUO_CUA_SDK_LIBRARY", "VIETDUO_DEVELOPMENT_ID", "VIETDUO_PRODUCTION_ID",
  "VIETDUO_INTERNAL_DATA_DIR_HOST", "VIETDUO_INTERNAL_DATA_DIR_LEASE",
  // The server's own settings, also previously `OPENMAUSBOT_*`: a cloud-credit key (server/cloud-credit-provider.ts),
  // server-side analytics (server/daily-checkin.ts), and two vitest-only opt-ins that skip a real engine call in a test
  // (server/drivers/local-inject.ts, server/drivers/claude-sign-in.ts).
  "VIETDUO_TRIAL_CREDIT_KEY", "VIETDUO_POSTHOG_KEY", "VIETDUO_PROBE_LOCAL_INJECT", "VIETDUO_READ_ACCOUNT_MODELS",
  // Families of per-provider or per-host credential names generated at runtime (server/drivers/codex-config-provider.ts,
  // server/drivers/local-inject.ts, server/drivers/acp/qwen.ts), previously under the separate `OPENMAUSBOT_` prefix:
  // that prefix was never added to BOX_ENV_VIETDUO_PREFIXES, so a boxed run has never actually received one of these: the
  // rename surfaces the gap but does not create it. Each literal name here is the family's own fixed stem, which the
  // scan captures whole because what follows is generated, not source text.
  "VIETDUO_CODEX_", "VIETDUO_LOCAL_", "VIETDUO_QWEN_",
]);

const ROOT = new URL("../../", import.meta.url);

/** The `VIETDUO_` names in the code the server runs, and in what starts it (the desktop app). */
function knownOmbNames(): string[] {
  const files = execFileSync("git", ["ls-files", "server", "shared", "packages", "electron"], { cwd: ROOT, encoding: "utf8" })
    .split("\n").filter((file) => /\.(?:ts|mts|mjs|cjs|js)$/.test(file) && !/\.test\.|\/testing\/|node-test/.test(file));
  const names = new Set<string>();
  for (const file of files) for (const match of readFileSync(new URL(file, ROOT), "utf8").matchAll(/\bVIETDUO_[A-Z0-9_]+\b/g)) names.add(match[0]);
  return [...names].sort();
}

describe("the box's environment allow-list", () => {
  it("keeps what an engine needs and drops the server's own settings and the control plane", () => {
    const kept = boxEnvironment({
      PATH: "/usr/bin", HOME: "/data", LANG: "C.UTF-8", TZ: "Europe/Berlin", LC_ALL: "C", TERM: "xterm",
      ANTHROPIC_API_KEY: "sk-ant-1", ANTHROPIC_BASE_URL: "http://127.0.0.1:18080/b/t/anthropic", CLAUDE_CONFIG_DIR: "/data/.claude",
      OPENAI_API_KEY: "sk-1", CODEX_HOME: "/data/.codex", VIETDUO_HOOK_URL: "http://127.0.0.1:8799/api/internal/hook", VIETDUO_COMMS_TOKEN: "cap",
      HTTPS_PROXY: "http://127.0.0.1:3128", NO_PROXY: "127.0.0.1", NPM_CONFIG_LOGLEVEL: "error", ELECTRON_RUN_AS_NODE: "1",
      VIETDUO_CLOUD_BOOTSTRAP_SECRET: "s", VIETDUO_CLOUD_MACHINE_ID: "m", VIETDUO_CLOUD_ADMIN_URL: "https://a", VIETDUO_LICENSE_KEY: "k",
      VIETDUO_DATA_DIR: "/data/.vietduo", VIETDUO_PORT: "8799", VIETDUO_LOOPBACK_TRUST: "owner", AWS_SECRET_ACCESS_KEY: "aws", SSH_AUTH_SOCK: "/x",
      SOME_RANDOM_NAME: "x", EMPTY: undefined,
    });
    expect(Object.keys(kept).sort()).toEqual([
      "ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL", "CLAUDE_CONFIG_DIR", "CODEX_HOME", "ELECTRON_RUN_AS_NODE", "HOME", "HTTPS_PROXY", "LANG", "LC_ALL",
      "NO_PROXY", "NPM_CONFIG_LOGLEVEL", "OPENAI_API_KEY", "PATH", "TERM", "TZ", "VIETDUO_COMMS_TOKEN", "VIETDUO_HOOK_URL",
    ]);
  });

  it("a denied name loses even against an allowing list or prefix, and the never-list beats everything", () => {
    expect(boxEnvironmentAllows("VIETDUO_COMMS_TOKEN")).toBe(true);
    expect(boxEnvironmentAllows("VIETDUO_COMMS_TOKEN", new Set(["VIETDUO_COMMS_TOKEN"]))).toBe(false);
    expect(boxEnvironmentAllows("ANTHROPIC_API_KEY", new Set(["ANTHROPIC_API_KEY"]))).toBe(false);
    expect(boxEnvironmentAllows("VIETDUO_COMPOSIO_BROKER_TOKEN")).toBe(false);
    for (const name of BOX_ENV_NEVER) expect(boxEnvironmentAllows(name), name).toBe(false);
    expect(boxEnvironmentAllows("VIETDUO_CLOUD_ANYTHING")).toBe(false);
    expect(boxEnvironmentAllows("VIETDUO_CLOUDFLARED_PATH")).toBe(false);
    expect(BOX_ENV_NAMES.has("PATH")).toBe(true);
  });

  // The CLI's session token and server address (server/headless/client.ts, scripts/mcp-server.ts): an operator may put
  // them in the server's environment, and nothing that runs in a box reads them. The engines' own VIETDUO_ keys
  // (VIETDUO_CODEX_API_KEY, VIETDUO_CHATGPT_TOKEN) still pass, and a spawn's allowEnv never lifts these two.
  it("keeps the CLI's session token and server address on the server, and the engines' VIETDUO_ keys in the box", () => {
    const kept = boxEnvironment(
      { VIETDUO_TOKEN: "vd_sess_x", VIETDUO_URL: "http://127.0.0.1:8799", VIETDUO_CODEX_API_KEY: "k", VIETDUO_CHATGPT_TOKEN: "t" },
      new Set(), new Set(["VIETDUO_TOKEN", "VIETDUO_URL"]),
    );
    expect(Object.keys(kept).sort()).toEqual(["VIETDUO_CHATGPT_TOKEN", "VIETDUO_CODEX_API_KEY"]);
  });

  it("keeps what Antigravity's runtime is started with: its harness, its file storage switch and the browser hook", () => {
    for (const name of ["ANTIGRAVITY_HARNESS_PATH", "AGY_ACP_FORCE_FILE_STORAGE", "BROWSER", "GEMINI_HOME"]) expect(boxEnvironmentAllows(name), name).toBe(true);
  });

  it("keeps Qoder's inherited sign-in and config folders, so a boxed qodercli finds the account the server sees", () => {
    for (const name of ["QODER_CONFIG_DIR", "QODER_CLI_HOME"]) expect(boxEnvironmentAllows(name), name).toBe(true);
    expect(boxEnvironmentAllows("QODER_PERSONAL_ACCESS_TOKEN", new Set(), new Set(["QODER_PERSONAL_ACCESS_TOKEN"]))).toBe(true);
  });

  it("passes Qoder's inherited token only into a spawn that vouches for it, never into another engine's box", () => {
    expect(boxEnvironmentAllows("QODER_PERSONAL_ACCESS_TOKEN")).toBe(false);
    expect(boxEnvironment({ QODER_PERSONAL_ACCESS_TOKEN: "t", QODER_CONFIG_DIR: "/q" })).toEqual({ QODER_CONFIG_DIR: "/q" });
    expect(spawnAllowEnv({ K: "k" }, { K: "k", QODER_PERSONAL_ACCESS_TOKEN: "t", CLINE_API_KEY: "c" }, ["QODER_PERSONAL_ACCESS_TOKEN", "CLINE_API_KEY"])).toEqual(["K", "QODER_PERSONAL_ACCESS_TOKEN"]);
    expect(spawnAllowEnv({}, {}, ["QODER_PERSONAL_ACCESS_TOKEN"])).toEqual([]);
  });

  it("keeps what Antigravity's native CLI is started with: no self-update, and the SSH_CONNECTION that keeps its sign-in in the profile", () => {
    for (const name of ["AGY_CLI_DISABLE_AUTO_UPDATE", "SSH_CONNECTION"]) expect(boxEnvironmentAllows(name), name).toBe(true);
    expect(boxEnvironment({ SSH_CONNECTION: "127.0.0.1 0 127.0.0.1 0", AGY_CLI_DISABLE_AUTO_UPDATE: "1" })).toEqual({ SSH_CONNECTION: "127.0.0.1 0 127.0.0.1 0", AGY_CLI_DISABLE_AUTO_UPDATE: "1" });
    // A server started over SSH: its own session's addresses never reach a box.
    expect(boxEnvironment({ SSH_CONNECTION: "203.0.113.7 51234 10.0.0.5 22", PATH: "/usr/bin" })).toEqual({ PATH: "/usr/bin" });
  });

  it("keeps the keys one spawn vouches for, under any name, past the allow-list and the deny, never past the never-list or VIETDUO_", () => {
    const deny = new Set(["OPENCODE_API_KEY", "VIETDUO_COMPOSIO_BROKER_TOKEN"]);
    const allow = new Set(["NANO_GPT_API_KEY", "OPENCODE_API_KEY", "VIETDUO_LICENSE_KEY", "VIETDUO_CLOUD_AI_TOKEN", "VIETDUO_COMPOSIO_BROKER_TOKEN"]);
    const env = { NANO_GPT_API_KEY: "n", OPENCODE_API_KEY: "o", VIETDUO_LICENSE_KEY: "l", VIETDUO_CLOUD_AI_TOKEN: "c", VIETDUO_COMPOSIO_BROKER_TOKEN: "b", DEEPSEEK_API_KEY: "d" };
    expect(boxEnvironment(env, deny, allow)).toEqual({ NANO_GPT_API_KEY: "n", OPENCODE_API_KEY: "o" });
    expect(boxEnvironment(env, deny)).toEqual({});
  });

  it("vouches only for the names the engine instance's own environment set, with its own value", () => {
    expect(instanceEnvNames({ NANO_GPT_API_KEY: "n", OPENCODE_API_KEY: "o", GONE: "g" }, { NANO_GPT_API_KEY: "n", OPENCODE_API_KEY: "server's", PATH: "/usr/bin" }))
      .toEqual(["NANO_GPT_API_KEY"]);
  });

  it("passes only the VIETDUO_ names a boxed process reads; an operator's own settings stay on the server", () => {
    const kept = boxEnvironment({
      VIETDUO_SIGNIN_SMTP_URL: "smtp://user:pass@mail.example.com", VIETDUO_SIGNIN_EMAILS: "a@example.com", VIETDUO_PHONE_SECRET_PUBLIC_KEY: "k",
      VIETDUO_TEST_INTERNAL_CAPABILITY_KEY: "k", VIETDUO_PUBLIC_URL: "https://x", VIETDUO_SOMETHING_NEW: "x", VIETDUO_EXTRA_PATH: "/opt/tools/bin",
      VIETDUO_MCP_TOKEN_BROWSER: "t", VIETDUO_GATE_CONFIG_ab12: "{}", VIETDUO_REMOTE_MCP_CONFIG_cd34: "{}", VIETDUO_HARNESS_URL: "http://127.0.0.1:8799",
    });
    expect(Object.keys(kept).sort()).toEqual(["VIETDUO_EXTRA_PATH", "VIETDUO_GATE_CONFIG_ab12", "VIETDUO_HARNESS_URL", "VIETDUO_MCP_TOKEN_BROWSER", "VIETDUO_REMOTE_MCP_CONFIG_cd34"]);
  });

  it("every VIETDUO_ name the server knows has a decision: passed to a bot's box or kept on the server", () => {
    // A name written out in full under a passed prefix (one MCP server's token) is passed with that prefix.
    const passed = (name: string) => BOX_ENV_VIETDUO_NAMES.has(name) || BOX_ENV_VIETDUO_PREFIXES.some((prefix) => name.startsWith(prefix));
    const undecided = knownOmbNames().filter((name) => !passed(name) && !SERVER_ONLY_OMB.has(name));
    expect(undecided, "add each to BOX_ENV_VIETDUO_NAMES in env.ts if a bot's engine, hook or MCP proxy reads it, else to SERVER_ONLY_OMB here").toEqual([]);
    expect([...BOX_ENV_VIETDUO_NAMES].filter((name) => SERVER_ONLY_OMB.has(name))).toEqual([]);
    for (const name of SERVER_ONLY_OMB) if (!name.endsWith("_")) expect(boxEnvironmentAllows(name), name).toBe(false);
  });

  it("returns a fresh object, never the caller's", () => {
    const source = { PATH: "/usr/bin" };
    const kept = boxEnvironment(source);
    kept.PATH = "/changed";
    expect(source.PATH).toBe("/usr/bin");
  });
});
