import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import * as desktop from "../../electron/vietduo-features.mjs";

describe("VietDuo feature switches", () => {
  it("are the same in the desktop app and the page", async () => {
    // The test setup switches them on for upstream's tests (src/testing/vietduo-features.ts): read the real file.
    const page = await vi.importActual<typeof import("./vietduo-features")>("./vietduo-features");
    expect(page.CLOUD_FEATURES_ENABLED).toBe(desktop.CLOUD_FEATURES_ENABLED);
    expect(page.UPDATES_CONSENT_ENABLED).toBe(desktop.UPDATES_CONSENT_ENABLED);
  });

  it("are off until VietDuo runs a Cloud and sends updates emails", () => {
    expect(desktop.CLOUD_FEATURES_ENABLED).toBe(false);
    expect(desktop.UPDATES_CONSENT_ENABLED).toBe(false);
  });

  it("main gives the page no Cloud bridge and offers no Add a Cloud while the Cloud is off", () => {
    const main = readFileSync(new URL("../../electron/main.mjs", import.meta.url), "utf8");
    expect(main).toContain('...(CLOUD_FEATURES_ENABLED && app.isPackaged && !desktopRemoteAccess ? ["--vd-company-desktop=1"] : [])');
    expect(main).toContain("...(CLOUD_FEATURES_ENABLED && cloudOffersAllowed() ? { onAddCloud:");
    expect(main).toContain("add: { choices: () => ({ cloud: CLOUD_FEATURES_ENABLED && cloudOffersAllowed(),");
    expect(main).toContain("if (CLOUD_FEATURES_ENABLED) checkInManagedComposio();");
  });
});
