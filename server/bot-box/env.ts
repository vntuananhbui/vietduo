// The environment a boxed process gets: an allow-list, never the server's whole environment. The drivers already strip
// the workspace credentials and every VIETDUO_CLOUD_ setting before a spawn (server/config.ts stripWorkspaceCredentialEnv);
// this is the second gate, applied at the box boundary, so a name a driver forgot never reaches a bot's shell.

/** Names a bot's engine, its tools and the proxies VietDuo starts inside the box may read. */
export const BOX_ENV_NAMES: ReadonlySet<string> = new Set([
  "PATH", "HOME", "USER", "LOGNAME", "SHELL", "HOSTNAME", "PWD",
  "LANG", "LANGUAGE", "TZ", "TERM", "COLORTERM", "TMPDIR", "NO_COLOR", "FORCE_COLOR", "CI", "DEBUG",
  "NODE_ENV", "NODE_OPTIONS", "NODE_EXTRA_CA_CERTS", "NODE_USE_ENV_PROXY", "SSL_CERT_FILE", "SSL_CERT_DIR", "CURL_CA_BUNDLE",
  "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "no_proxy", "all_proxy",
  "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_RUNTIME_DIR", "DISPLAY", "WAYLAND_DISPLAY",
  "AGENT_BROWSER_EXECUTABLE_PATH", "BROWSER", "BASH_MAX_TIMEOUT_MS", "ELECTRON_RUN_AS_NODE", "PYTHONUNBUFFERED", "PYTHONDONTWRITEBYTECODE",
  "GIT_AUTHOR_NAME", "GIT_AUTHOR_EMAIL", "GIT_COMMITTER_NAME", "GIT_COMMITTER_EMAIL",
  // Antigravity's native CLI keeps each profile's Google sign-in in that profile's own file only while this is set
  // (server/drivers/antigravity-acp.ts sets a fixed value); without it, it waits on an OS keyring the box does not have.
  "SSH_CONNECTION",
  // The engines' own telemetry opt-outs, set while usage data is off.
  "QWEN_TELEMETRY_ENABLED", "QWEN_USAGE_STATISTICS_ENABLED",
]);

/** The one SSH_CONNECTION value a box may see (server/drivers/antigravity-acp.ts starts the native CLI with it). */
export const BOX_SSH_CONNECTION = "127.0.0.1 0 127.0.0.1 0";

/** VietDuo's own variables a boxed process reads: what the harness sets for a bot's engine, its hooks and the MCP
 * proxies it starts. Security: no other `VIETDUO_` name passes, whatever the operator set on the server (an SMTP URL, a
 * token); env.test.ts lists every `VIETDUO_` name the server knows, so a new one needs a decision. */
export const BOX_ENV_VIETDUO_NAMES: ReadonlySet<string> = new Set([
  "VIETDUO_HARNESS_URL", "VIETDUO_BOT_ID", "VIETDUO_THREAD_ID", "VIETDUO_COMMS_TOKEN", "VIETDUO_EXTERNAL_RUNTIME",
  "VIETDUO_CHIEF_OF_STAFF", "VIETDUO_VIETDUO", "VIETDUO_SKILL_AUTHORING_ENABLED", "VIETDUO_SKILL_BURGER", "VIETDUO_MEMORY_ENABLED", "VIETDUO_SHARED_COMPUTERS_ENABLED",
  "VIETDUO_VOICE_NOTES", "VIETDUO_SPEECH", "VIETDUO_X_RESEARCH", "VIETDUO_RESEARCH", "VIETDUO_TEAM_PEOPLE", "VIETDUO_TEAM_BOARD", "VIETDUO_COMPUTER_SELECTION", "VIETDUO_ROOM",
  "VIETDUO_IMAGE_GENERATION", "VIETDUO_VIDEO_GENERATION", "VIETDUO_MEETINGS", "VIETDUO_APP_HOSTING", "VIETDUO_TOOLS_OFF", "VIETDUO_LOCAL_VM", "VIETDUO_TEAMMATE_SKILLS", "VIETDUO_AGENTS_TOOL_BRIDGE", "VIETDUO_AGENTS_DEFER_TOOLS", "VIETDUO_TOOL_LIMIT", "VIETDUO_TOOL_SCHEMA_PROFILE",
  "VIETDUO_TOOL_LIST_SHARE", "VIETDUO_TOOL_LIST_RECORD", "VIETDUO_MCP_TEXT_ONLY", "VIETDUO_MCP_CLOCK_DIR",
  "VIETDUO_MCP_CONFIG", "VIETDUO_MCP_RESTART", "VIETDUO_MCP_RESULT_BUDGET",
  "VIETDUO_HOOK_URL", "VIETDUO_HOOK_TOKEN_FILE", "VIETDUO_HOOK_TIMEOUT_MS", "VIETDUO_PERMISSION_TOOL_SCOPE",
  "VIETDUO_CONNECTOR_UPSTREAM_URL", "VIETDUO_CONNECTOR_UPSTREAM_HEADERS", "VIETDUO_CONNECTOR_TOKEN", "VIETDUO_CONNECTOR_ALLOWED_TOOLS",
  "VIETDUO_CONNECTOR_SERVICE_SLUGS", "VIETDUO_CONNECTOR_APP_TOOLS", "VIETDUO_CONNECTOR_APP_TOOL_NAMES",
  "VIETDUO_GATE_NAME", "VIETDUO_GATE_UPSTREAM", "VIETDUO_GATE_BUDGET", "VIETDUO_GATE_SPILL_DIR", "VIETDUO_GATE_SPILL_HINT", "VIETDUO_GATE_TOOL_SCOPE",
  "VIETDUO_GATE_DIRECTORY", "VIETDUO_GATE_SEARCH", "VIETDUO_GATE_RECORD", "VIETDUO_GATE_APPS", "VIETDUO_REMOTE_MCP_SERVER", "VIETDUO_REMOTE_MCP_DIRECTORY", "VIETDUO_REMOTE_MCP_APPS",
  "VIETDUO_CONTROL_URL", "VIETDUO_CONTROL_TOKEN", "VIETDUO_COMPUTER_JOURNAL", "VIETDUO_CUA_ARGS", "VIETDUO_CUA_COMMAND", "VIETDUO_CUA_PLATFORM", "VIETDUO_HOST_FILES",
  "VIETDUO_PHONE_TOKEN", "VIETDUO_ADB_PATH", "VIETDUO_RESOURCES_PATH", "VIETDUO_CODEX_AUTH_SOCKET", "VIETDUO_CODEX_AUTH_SECRET",
  "VIETDUO_COPILOT_MCP_CONFIG", "VIETDUO_BROWSER_PROFILE", "VIETDUO_BOX_PROBE", "VIETDUO_EXTRA_PATH", "VIETDUO_TEST_SEALED_PATH",
  // Codex's own direct-API and ChatGPT-plan credentials (server/drivers/codex.ts): before the rename these carried a
  // separate, broader prefix that this allow-list's own name did not share, so collapsing both onto one prefix would
  // otherwise drop them silently.
  "VIETDUO_CODEX_API_KEY", "VIETDUO_CHATGPT_TOKEN",
  // The managed-desktop/hosted-models org credential Codex reads the same way (server/hosted-models.ts,
  // server/managed-desktop.ts, server/drivers/codex.ts): the same, previously-separate-prefix situation as the two above.
  "VIETDUO_COMPANY_API_KEY",
]);
/** Families of the same, one variable per server or kind: a harness MCP server's token, a gated or remote server's config,
 * and a saved Skill Burger's inputs, which its shell steps read as VIETDUO_ARG_<NAME> (set per step, never from the server's own environment). */
export const BOX_ENV_VIETDUO_PREFIXES: readonly string[] = ["VIETDUO_MCP_TOKEN_", "VIETDUO_GATE_CONFIG_", "VIETDUO_REMOTE_MCP_CONFIG_", "VIETDUO_ARG_"];

/** Prefixes of the engines' own settings and keys (T0b replaces the keys with per-turn broker tokens). */
export const BOX_ENV_PREFIXES: readonly string[] = [
  "LC_", "VIETDUO_", "NPM_CONFIG_", "npm_config_",
  "ANTHROPIC_", "CLAUDE_", "CODEX_", "OPENAI_", "OPENCODE_", "OPENROUTER_", "GEMINI_", "GOOGLE_", "GROK_", "XAI_",
  "MISTRAL_", "CEREBRAS_", "GROQ_", "GREENFERENCE_", "MODELGO_", "META_", "MINIMAX_", "KIMI_", "MOONSHOT_", "CURSOR_", "FACTORY_", "CLINE_", "HERMES_",
  "QODER_", "MUSE_", "PI_", "DWEB_", "UNSLOTH_", "FAKE_CLAUDE_", "MCP_", "ANTIGRAVITY_", "AGY_",
];

/** Never, whatever the allow-list says: the control plane's settings and secrets, and the server's own placement. The
 * CLI's session token and server address (server/headless/client.ts) too: nothing in a box reads them, and one an
 * operator set on the server would otherwise pass under the engines' VIETDUO_ prefix. */
export const BOX_ENV_NEVER: ReadonlySet<string> = new Set([
  "VIETDUO_LICENSE_KEY", "VIETDUO_INSTALLATION_CREDENTIAL", "VIETDUO_LOOPBACK_TRUST", "VIETDUO_CLOUD_SECRETS_FD", "VIETDUO_CLOUD_CLOCK_FD",
  "VIETDUO_DATA_DIR", "VIETDUO_STATIC_DIR", "VIETDUO_DUCKDB_DIR", "VIETDUO_PORT", "VIETDUO_WEBHOOK_PORT",
  "VIETDUO_TOKEN", "VIETDUO_URL",
]);
export const BOX_ENV_NEVER_PREFIXES: readonly string[] = ["VIETDUO_CLOUD_"];

/** Inherited keys an engine prefix admits, but which belong to that one engine: they pass only into a spawn that lists
 * them in `allow` (its driver's credentialEnv), so a boxed Codex never gets Qoder's token. */
export const BOX_ENV_OWN_ENGINE_ONLY: ReadonlySet<string> = new Set(["QODER_PERSONAL_ACCESS_TOKEN"]);


/** `allow` is what one spawn vouches for: the keys the person saved for its engine, under whatever name that engine reads
 * (NANO_GPT_API_KEY, OPENCODE_API_KEY). Security: it lifts the allow-list and `deny` for that process only, and never for
 * a name of VietDuo's own (`VIETDUO_`) or one on the never-list. */
export function boxEnvironmentAllows(name: string, deny: ReadonlySet<string> = new Set(), allow: ReadonlySet<string> = new Set()): boolean {
  if (BOX_ENV_NEVER.has(name) || BOX_ENV_NEVER_PREFIXES.some((prefix) => name.startsWith(prefix))) return false;
  if (allow.has(name) && !name.startsWith("VIETDUO_")) return true;
  if (deny.has(name) || BOX_ENV_OWN_ENGINE_ONLY.has(name)) return false;
  if (name.startsWith("VIETDUO_")) return BOX_ENV_VIETDUO_NAMES.has(name) || BOX_ENV_VIETDUO_PREFIXES.some((prefix) => name.startsWith(prefix));
  return BOX_ENV_NAMES.has(name) || BOX_ENV_PREFIXES.some((prefix) => name.startsWith(prefix));
}

/** The box's environment: the allowed names of `env` with a value, in a fresh object. `deny` adds names (the workspace
 * credentials) that are refused even when a prefix would allow them. */
export function boxEnvironment(
  env: Record<string, string | undefined>,
  deny: ReadonlySet<string> = new Set(),
  allow: ReadonlySet<string> = new Set(),
): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined || !boxEnvironmentAllows(name, deny, allow)) continue;
    // Security: only the fixed value an engine is started with passes, never the server's own SSH session (its addresses).
    if (name === "SSH_CONNECTION" && value !== BOX_SSH_CONNECTION) continue;
    kept[name] = value;
  }
  return kept;
}

/** The names of `env` that hold the value `instance` gave them: what the environment configured for one engine instance
 * (its saved keys) put in a spawn, for that spawn's `allowEnv`. */
export function instanceEnvNames(instance: Readonly<Record<string, string>>, env: Record<string, string | undefined>): string[] {
  return Object.keys(instance).filter((name) => env[name] !== undefined && env[name] === instance[name]);
}

/** One engine spawn's `allowEnv`: the instance's saved keys, and those of the driver's own keys (`credentialEnv`) that are
 * set in `env` and pass only where that engine vouches for them. */
export function spawnAllowEnv(instance: Readonly<Record<string, string>>, env: Record<string, string | undefined>, credentialEnv: readonly string[] = []): string[] {
  return [...instanceEnvNames(instance, env), ...credentialEnv.filter((name) => BOX_ENV_OWN_ENGINE_ONLY.has(name) && env[name] !== undefined)];
}
