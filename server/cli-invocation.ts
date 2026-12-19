/** How this CLI was started, so every command it prints can be pasted as is: `npx vietduo`, `pnpm vietduo` in a
 * checkout, the Docker image's `docker compose exec vietduo vietduo` (VIETDUO_CLI_PREFIX), or plain `vietduo`. */
export function cliPrefix(env: NodeJS.ProcessEnv = process.env, script = process.argv[1] ?? ""): string {
  const fixed = env.VIETDUO_CLI_PREFIX?.trim();
  if (fixed) return fixed;
  if (env.npm_lifecycle_event === "vietduo") return "pnpm vietduo";
  // npm 7+ runs an `npx` package from its cache's `_npx` folder (npm_command=exec alone also marks `npx vitest`).
  if (/[\\/]_npx[\\/]/.test(script)) return "npx vietduo";
  return "vietduo";
}

/** `vietduo <rest>` the way this CLI was started. */
export function cliCommand(rest: string, env?: NodeJS.ProcessEnv, script?: string): string {
  return `${cliPrefix(env, script)} ${rest}`;
}
