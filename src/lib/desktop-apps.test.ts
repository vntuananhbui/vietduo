// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

import { readDesktopAppIcon } from "./desktop-apps";

afterEach(() => { delete (window as { ogb?: unknown }).ogb; });

describe("readDesktopAppIcon", () => {
  it("caches a found icon, so a second read never calls the bridge again", async () => {
    let calls = 0;
    (window as unknown as { ogb: { desktopApps: { icon(key: string): Promise<string | null> } } }).ogb = {
      desktopApps: { icon: async () => { calls += 1; return "data:image/png;base64,x"; } },
    };
    expect(await readDesktopAppIcon("a")).toBe("data:image/png;base64,x");
    expect(await readDesktopAppIcon("a")).toBe("data:image/png;base64,x");
    expect(calls).toBe(1);
  });

  it("retries a key whose file had no icon yet, instead of showing a letter tile forever", async () => {
    let found = false;
    (window as unknown as { ogb: { desktopApps: { icon(key: string): Promise<string | null> } } }).ogb = {
      desktopApps: { icon: async () => (found ? "data:image/png;base64,y" : null) },
    };
    expect(await readDesktopAppIcon("b")).toBeNull();
    found = true;
    expect(await readDesktopAppIcon("b")).toBe("data:image/png;base64,y");
  });
});
