import { expect, it } from "vitest";

import { botLimitRefusal, workspaceBotLimit } from "./bot-limit.ts";
import { cloudHomeConfigured } from "./cloud-home.ts";
import { hostedWorkspaceConfigured } from "./enterprise.ts";
import { threadEventLogMaxBytes, type AppConfig } from "./config.ts";
import { DEFAULT_THREAD_EVENT_LOG_MAX_BYTES, threadLogCapOrDefault } from "./thread-log-rotation.ts";

it("a workspace at its bot limit says the limit and what to do about it", () => {
  expect(botLimitRefusal(100)).toMatch(/already has 100 bots.*To add another, delete a bot you no longer need, or create the new bots in another workspace\./);
});

it("a self-hosted server raises the workspace bot limit with VIETDUO_MAX_WORKSPACE_BOTS, up to the ceiling", () => {
  const limit = (value: string) => workspaceBotLimit({ VIETDUO_MAX_WORKSPACE_BOTS: value }, true);
  expect(workspaceBotLimit({}, true)).toEqual({ limit: 100, ignored: null });
  expect(limit("")).toEqual({ limit: 100, ignored: null });
  expect(limit("250")).toEqual({ limit: 250, ignored: null });
  expect(limit(" 250 ")).toEqual({ limit: 250, ignored: null });
  expect(limit("100")).toEqual({ limit: 100, ignored: null });
  expect(limit("10000")).toEqual({ limit: 10_000, ignored: null });
  expect(limit("999999")).toMatchObject({ limit: 10_000, ignored: expect.stringContaining("above 10000") });
  expect(limit("9".repeat(400))).toMatchObject({ limit: 10_000 });
});

it("VIETDUO_MAX_WORKSPACE_BOTS never lowers the limit, and anything but a whole number keeps 100", () => {
  for (const value of ["0", "-5", "50", "99", "abc", "2.5", "250.0", "1e3", "0x200", "+300", "Infinity", "300 bots"]) {
    expect(workspaceBotLimit({ VIETDUO_MAX_WORKSPACE_BOTS: value }, true), value).toMatchObject({ limit: 100, ignored: expect.stringContaining("whole number") });
  }
});

it("a Cloud home or a Cloud team keeps the plan's 100 bots and says the setting was ignored", () => {
  const cloudHome = { VIETDUO_CLOUD_ROLE: "home", VIETDUO_MAX_WORKSPACE_BOTS: "5000" }, cloudTeam = { VIETDUO_CLOUD_ROLE: "team", VIETDUO_MAX_WORKSPACE_BOTS: "5000" };
  // The server's own signal (server/index.ts): self-hosted is neither a Cloud home nor a hosted workspace. This build
  // never loads a licence layer, so hostedWorkspaceConfigured() is always false: only a Cloud home or team is managed.
  const selfHosted = (env: NodeJS.ProcessEnv) => !cloudHomeConfigured(env) && !hostedWorkspaceConfigured(env);
  for (const env of [cloudHome, cloudTeam]) {
    expect(selfHosted(env)).toBe(false);
    expect(workspaceBotLimit(env, selfHosted(env))).toMatchObject({ limit: 100, ignored: expect.stringContaining("ignored on a VietDuo Cloud or hosted workspace") });
  }
  expect(workspaceBotLimit({ VIETDUO_CLOUD_ROLE: "home" }, false)).toEqual({ limit: 100, ignored: null });
  const own = { VIETDUO_MAX_WORKSPACE_BOTS: "5000" };
  expect(workspaceBotLimit(own, selfHosted(own))).toEqual({ limit: 5000, ignored: null });
  // Setting VIETDUO_ADMIN_URL alone no longer makes a server "hosted": that required an enterprise licence this build never
  // loads, so such a server raises its own bot limit like any other self-hosted one.
  const hosted = { VIETDUO_ADMIN_URL: "https://admin.example.test", VIETDUO_ADMIN_WORKSPACE: "acme", VIETDUO_MAX_WORKSPACE_BOTS: "5000" };
  expect(selfHosted(hosted)).toBe(true);
  expect(workspaceBotLimit(hosted, selfHosted(hosted))).toEqual({ limit: 5000, ignored: null });
});

it("event logs are trimmed past a default ceiling where no limit is set, and past the person's limit where one is", () => {
  const none = {} as AppConfig, set = { threads: { maxConcurrentPerBot: 2, eventLogMaxBytes: 1024 * 1024 } } as AppConfig;
  expect(threadEventLogMaxBytes(none)).toBeNull();
  expect(threadLogCapOrDefault(threadEventLogMaxBytes(none))).toBe(DEFAULT_THREAD_EVENT_LOG_MAX_BYTES);
  expect(threadLogCapOrDefault(threadEventLogMaxBytes(set))).toBe(1024 * 1024);
});
