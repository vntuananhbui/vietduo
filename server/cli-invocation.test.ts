import { describe, expect, it } from "vitest";

import { cliCommand, cliPrefix } from "./cli-invocation.ts";

describe("cliPrefix", () => {
  it("prints commands the way the CLI was started", () => {
    expect(cliPrefix({}, "/home/me/.npm/_npx/1a2b/node_modules/vietduo/dist-server/vietduo.js")).toBe("npx vietduo");
    expect(cliPrefix({ npm_command: "exec" }, "/repo/node_modules/vitest/vitest.mjs"), "another tool run by npx").toBe("vietduo");
    expect(cliPrefix({ npm_lifecycle_event: "vietduo" }, "/repo/server/vietduo.ts")).toBe("pnpm vietduo");
    expect(cliPrefix({ VIETDUO_CLI_PREFIX: "docker compose exec vietduo vietduo" }, "/app/dist-server/vietduo.js")).toBe("docker compose exec vietduo vietduo");
    expect(cliPrefix({}, "/usr/lib/node_modules/vietduo/dist-server/vietduo.js")).toBe("vietduo");
    expect(cliCommand("pair", {}, "C:\\Users\\me\\AppData\\Local\\npm-cache\\_npx\\9\\node_modules\\vietduo\\x.js")).toBe("npx vietduo pair");
  });
});
