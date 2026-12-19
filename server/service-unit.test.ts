import { describe, expect, it } from "vitest";

import {
  checkSentinelInstall, launchdPlist, sentinelCommand, sentinelLaunchdPlist, sentinelServicePlan, sentinelSystemdService, sentinelSystemdTimer,
  sentinelUnitCommand, serviceCommand, servicePlan, shippedSentinelCli, systemdUnit, unstableInstallWarning, type ServiceSpec,
} from "./service-unit.ts";

const spec: ServiceSpec = {
  node: "/usr/bin/node",
  script: "/usr/lib/node_modules/vietduo/cli.js",
  serveArgs: ["--port", "8799", "--data-dir", "/home/duo/.vietduo", "--domain", "duo.example.com", "--no-pair"],
  dataDir: "/home/duo/.vietduo",
  user: "vietduo",
  home: "/home/duo",
  bindsLowPorts: true,
  label: "agentada",
};

describe("service units", () => {
  it("runs the same serve command, with strip-types only for a checkout", () => {
    expect(serviceCommand(spec)).toEqual(["/usr/bin/node", "/usr/lib/node_modules/vietduo/cli.js", "serve", ...spec.serveArgs]);
    expect(serviceCommand({ ...spec, script: "/srv/VietDuo/server/vietduo.ts" })[1]).toBe("--experimental-strip-types");
  });

  it("renders a systemd unit that restarts, runs as the user, and grants low ports only for --domain", () => {
    const unit = systemdUnit(spec);
    expect(unit).toContain("Description=VietDuo (agentada)");
    expect(unit).toContain("User=duo");
    expect(unit).toContain("Environment=VIETDUO_DATA_DIR=/home/duo/.vietduo");
    expect(unit).toContain("ExecStart=/usr/bin/node /usr/lib/node_modules/vietduo/cli.js serve --port 8799 --data-dir /home/duo/.vietduo --domain duo.example.com --no-pair");
    expect(unit).toContain("ExecReload=/bin/kill -HUP $MAINPID");
    expect(unit).toContain("Restart=always");
    expect(unit).toContain("AmbientCapabilities=CAP_NET_BIND_SERVICE");
    expect(unit).toContain("WantedBy=multi-user.target");
    const local = systemdUnit({ ...spec, bindsLowPorts: false, serveArgs: ["--port", "8799", "--data-dir", "/home/duo/.vietduo"] });
    expect(local).not.toContain("CAP_NET_BIND_SERVICE");
    expect(systemdUnit({ ...spec, dataDir: "/home/duo/My Data", serveArgs: ["--data-dir", "/home/duo/My Data"] })).toContain('ExecStart=/usr/bin/node /usr/lib/node_modules/vietduo/cli.js serve --data-dir "/home/duo/My Data"');
  });

  it("renders a launchd agent that keeps the server alive and logs under the data dir", () => {
    const plist = launchdPlist({ ...spec, home: "/Users/duo", dataDir: "/Users/duo/.vietduo" });
    expect(plist).toContain("<string>com.vietduo.serve</string>");
    expect(plist).toContain("<string>/usr/bin/node</string>");
    expect(plist).toContain("<string>serve</string>");
    expect(plist).toContain("<string>duo.example.com</string>");
    expect(plist).toContain("<key>KeepAlive</key>");
    expect(plist).toContain("/Users/duo/.vietduo/logs/service.log");
    // ~/.local/bin is where the Claude Code native installer puts `claude` (and where `codex` and `tailscale` wrappers live)
    expect(plist).toContain("<string>/Users/duo/.local/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>");
    expect(launchdPlist({ ...spec, serveArgs: ["--label", "a & b <c>"] })).toContain("<string>a &amp; b &lt;c&gt;</string>");
  });

  it("refuses to point a service at an npx cache, and knows where each platform's file goes", () => {
    expect(unstableInstallWarning("/home/duo/.npm/_npx/abc123/node_modules/vietduo/cli.js")).toMatch(/npm install -g vietduo/);
    expect(unstableInstallWarning("/usr/lib/node_modules/vietduo/cli.js")).toBeNull();
    const linux = servicePlan("linux", "/home/duo/.vietduo");
    expect(linux?.installed).toBe("/etc/systemd/system/vietduo.service");
    expect(linux?.activate.join("\n")).toContain("systemctl enable --now vietduo");
    const mac = servicePlan("darwin", "/Users/duo/.vietduo", "/Users/duo");
    expect(mac?.installed).toBe("/Users/duo/Library/LaunchAgents/com.vietduo.serve.plist");
    expect(mac?.activate.join("\n")).toContain("launchctl bootstrap gui/$(id -u)");
    expect(servicePlan("win32", "C:\\x")).toBeNull();
  });

  it("renders Sentinel as a launchd agent on an interval, under its own label, logging outside the data dir", () => {
    const out = "/Users/duo/Library/Application Support/vietduo-sentinel";
    const sentinel = { node: "/usr/bin/node", script: "/usr/lib/node_modules/vietduo/cli.js", dataDir: "/Users/duo/.vietduo", home: "/Users/duo", out };
    expect(sentinelCommand(sentinel)).toEqual(["/usr/bin/node", "/usr/lib/node_modules/vietduo/cli.js", "sentinel", "--once", "--data-dir", "/Users/duo/.vietduo", "--out", out]);
    expect(sentinelCommand({ ...sentinel, script: "/srv/VietDuo/server/vietduo.ts" })[1]).toBe("--experimental-strip-types");
    const plist = sentinelLaunchdPlist(sentinel);
    expect(plist).toContain("<string>com.vietduo.sentinel</string>");
    expect(plist).toContain("<key>StartInterval</key>\n\t<integer>120</integer>");
    expect(plist).toContain("<string>sentinel</string>");
    expect(plist).not.toContain("KeepAlive");
    expect(plist).toContain(`<string>${out}/sentinel.log</string>`);
    expect(plist).not.toContain(".vietduo/logs");
    const mac = sentinelServicePlan("darwin", out, "/Users/duo");
    expect(mac?.files).toEqual([{ name: "com.vietduo.sentinel.plist", installed: "/Users/duo/Library/LaunchAgents/com.vietduo.sentinel.plist" }]);
    // a path with a space is one argument in the printed commands
    expect(mac?.activate[0]).toBe("mkdir -p /Users/duo/Library/LaunchAgents && cp '/Users/duo/Library/Application Support/vietduo-sentinel/com.vietduo.sentinel.plist' /Users/duo/Library/LaunchAgents/com.vietduo.sentinel.plist");
    expect(mac?.deactivate[0]).toBe("launchctl bootout gui/$(id -u)/com.vietduo.sentinel");
  });

  it("renders Sentinel as a systemd user timer, with no root", () => {
    const sentinel = { node: "/usr/bin/node", script: "/usr/lib/node_modules/vietduo/cli.js", dataDir: "/home/duo/My Data", home: "/home/duo", out: "/home/duo/.local/state/vietduo-sentinel" };
    const unit = sentinelSystemdService(sentinel);
    expect(unit).toContain("Type=oneshot");
    expect(unit).toContain('ExecStart=/usr/bin/node /usr/lib/node_modules/vietduo/cli.js sentinel --once --data-dir "/home/duo/My Data" --out /home/duo/.local/state/vietduo-sentinel');
    expect(unit).not.toContain("User=");
    expect(sentinelSystemdTimer()).toContain("OnUnitActiveSec=120s");
    expect(sentinelSystemdTimer()).toContain("WantedBy=timers.target");
    const linux = sentinelServicePlan("linux", sentinel.out, "/home/duo");
    expect(linux?.files.map((file) => file.installed)).toEqual(["/home/duo/.config/systemd/user/vietduo-sentinel.service", "/home/duo/.config/systemd/user/vietduo-sentinel.timer"]);
    expect(linux?.activate[0]).toContain("cp /home/duo/.local/state/vietduo-sentinel/vietduo-sentinel.service");
    expect(linux?.activate.join("\n")).toContain("systemctl --user enable --now vietduo-sentinel.timer");
    expect(linux?.activate.join("\n")).not.toContain("sudo");
    expect(sentinelServicePlan("win32", "C:\\x")).toBeNull();
  });

  it("finds the CLI the installed desktop app ships, and runs it as Node", () => {
    const app = "/Applications/VietDuo.app/Contents";
    const present = new Set([`${app}/MacOS/VietDuo`, `${app}/Resources/server/vietduo.js`]);
    expect(shippedSentinelCli("darwin", "/Users/duo", (path) => present.has(path))).toEqual({ node: `${app}/MacOS/VietDuo`, script: `${app}/Resources/server/vietduo.js` });
    const user = "/Users/duo/Applications/VietDuo.app/Contents";
    expect(shippedSentinelCli("darwin", "/Users/duo", (path) => path.startsWith(user))?.script).toBe(`${user}/Resources/server/vietduo.js`);
    expect(shippedSentinelCli("linux", "/home/duo", (path) => path.startsWith("/opt/VietDuo/"))).toEqual({ node: "/opt/VietDuo/vietduo", script: "/opt/VietDuo/resources/server/vietduo.js" });
    // an app with its script missing, or one released before Sentinel, is no CLI for it
    expect(shippedSentinelCli("darwin", "/Users/duo", (path) => path.endsWith("MacOS/VietDuo"))).toBeNull();
    expect(shippedSentinelCli("darwin", "/Users/duo", (path) => present.has(path), () => false)).toBeNull();
    expect(shippedSentinelCli("win32", "C:\\Users\\duo", () => true)).toBeNull();

    const spec = { node: `${app}/MacOS/VietDuo`, script: `${app}/Resources/server/vietduo.js`, dataDir: "/Users/duo/.vietduo", home: "/Users/duo", out: "/tmp/s", electronRunAsNode: true };
    expect(sentinelLaunchdPlist(spec)).toContain("<key>ELECTRON_RUN_AS_NODE</key>\n\t\t<string>1</string>");
    expect(sentinelSystemdService(spec)).toContain("Environment=ELECTRON_RUN_AS_NODE=1");
    expect(sentinelLaunchdPlist({ ...spec, electronRunAsNode: false })).not.toContain("ELECTRON_RUN_AS_NODE");
  });

  it("keeps every path one quoted value in the systemd unit, and refuses one no unit can hold", () => {
    const spec = { node: "/usr/bin/node", script: "/srv/vietduo/cli.js", dataDir: "/home/duo/100% $HOME\\", home: "/home/my duo", out: "/home/my duo/.local/state/vietduo-sentinel" };
    const unit = sentinelSystemdService(spec);
    expect(unit).toContain('Environment="HOME=/home/my duo"');
    // % is no specifier, $ no variable, and the trailing backslash no continuation
    expect(unit).toContain('"/home/duo/100%% $$HOME\\\\"');
    expect(sentinelUnitCommand(unit)).toEqual({ node: "/usr/bin/node", script: "/srv/vietduo/cli.js" });
    expect(sentinelUnitCommand(sentinelSystemdService({ ...spec, script: "/srv/100% $x/cli.js" }))?.script).toBe("/srv/100% $x/cli.js");
    for (const bad of ["/home/duo\n[Service]\nExecStartPre=/bin/true", "/home/duo\r", "/home/\0duo"]) {
      expect(() => sentinelSystemdService({ ...spec, home: bad })).toThrow(/line break or NUL/);
      expect(() => sentinelLaunchdPlist({ ...spec, dataDir: bad })).toThrow(/line break or NUL/);
    }
  });

  it("reads back what an installed unit runs, and calls it stale when either path is gone", () => {
    const spec = { node: "/opt/node & co/bin/node", script: "/srv/vietduo/cli.js", dataDir: "/home/duo/My Data", home: "/home/duo", out: "/home/duo/.local/state/vietduo-sentinel" };
    expect(sentinelUnitCommand(sentinelLaunchdPlist(spec))).toEqual({ node: "/opt/node & co/bin/node", script: "/srv/vietduo/cli.js" });
    expect(sentinelUnitCommand(sentinelSystemdService(spec))).toEqual({ node: "/opt/node & co/bin/node", script: "/srv/vietduo/cli.js" });
    expect(sentinelUnitCommand("[Service]\nType=oneshot\n")).toBeNull();

    const unit = "/home/duo/.config/systemd/user/vietduo-sentinel.service";
    const timer = "/home/duo/.config/systemd/user/vietduo-sentinel.timer";
    const files = new Map([[unit, sentinelSystemdService(spec)]]);
    const fs = (present: string[]) => ({ exists: (path: string) => files.has(path) || present.includes(path), read: (path: string) => files.get(path)! });
    expect(checkSentinelInstall("linux", "/home/duo", fs([spec.node, spec.script, timer]))).toMatchObject({ status: "ok", unit });
    expect(checkSentinelInstall("linux", "/home/duo", fs([spec.node, timer]))).toMatchObject({ status: "stale", missing: ["/srv/vietduo/cli.js"] });
    // the service without its timer never runs
    expect(checkSentinelInstall("linux", "/home/duo", fs([spec.node, spec.script]))).toMatchObject({ status: "stale", missing: [timer] });
    expect(checkSentinelInstall("darwin", "/Users/duo", fs([]))).toEqual({ status: "not_installed", unit: "/Users/duo/Library/LaunchAgents/com.vietduo.sentinel.plist" });
    files.set(unit, "garbage");
    expect(checkSentinelInstall("linux", "/home/duo", fs([]))).toEqual({ status: "unreadable", unit });
    expect(checkSentinelInstall("win32", "C:\\Users\\duo", fs([]))).toEqual({ status: "unsupported" });
  });
});
