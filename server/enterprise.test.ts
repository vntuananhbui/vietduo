import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { createWorkspaceAccess, describeEdition, editionForMembers, editionStatus, entitled, hostedWorkspaceConfiguration, hostedWorkspaceConfigured, licenseWarning, sharedWorkspaceFullAccessConfigured, loadEnterpriseLayer } from "./enterprise.ts";
import { SessionRegistry } from "./sessions.ts";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("enterprise hook point", () => {
  it("requires an explicit operator policy on a complete portal-managed non-desktop workspace", () => {
    const env = { VIETDUO_ADMIN_URL: "https://admin.example.test", VIETDUO_ADMIN_WORKSPACE: "acme", VIETDUO_PUBLIC_URL: "https://acme.example.test",
      VIETDUO_ADMIN_MEMBERSHIP: "portal", VIETDUO_SHARED_WORKSPACE_FULL_ACCESS: "1" };
    expect(sharedWorkspaceFullAccessConfigured(env)).toBe(true);
    for (const patch of [
      { VIETDUO_SHARED_WORKSPACE_FULL_ACCESS: undefined }, { VIETDUO_SHARED_WORKSPACE_FULL_ACCESS: "true" },
      { VIETDUO_DESKTOP_PARENT: "1" }, { VIETDUO_ADMIN_MEMBERSHIP: "local" }, { VIETDUO_ADMIN_MEMBERSHIP: undefined },
      { VIETDUO_ADMIN_URL: "http://admin.example.test" }, { VIETDUO_PUBLIC_URL: "" }, { VIETDUO_ADMIN_WORKSPACE: "" },
    ]) expect(sharedWorkspaceFullAccessConfigured({ ...env, ...patch })).toBe(false);
    expect(sharedWorkspaceFullAccessConfigured({ VIETDUO_SHARED_WORKSPACE_FULL_ACCESS: "1" })).toBe(false);
  });
  it("is never a hosted workspace: this build has no licence layer to open one, whatever the environment says", () => {
    for (const env of [{}, { VIETDUO_PUBLIC_URL: "https://legacy.example.test" }, { VIETDUO_ADMIN_URL: "" }, { VIETDUO_ADMIN_WORKSPACE: "acme" }, { VIETDUO_ADMIN_MEMBERSHIP: "portal" }]) {
      expect(hostedWorkspaceConfigured(env)).toBe(false);
    }
    const dir = mkdtempSync(join(tmpdir(), "vd-workspace-"));
    dirs.push(dir);
    const sessions = new SessionRegistry({ file: join(dir, "sessions.json") });
    expect(createWorkspaceAccess({ sessions, cookieName: "session", closeSessionStreams() {}, env: {} })).toBeNull();
    expect(createWorkspaceAccess({ sessions, cookieName: "session", closeSessionStreams() {}, env: { VIETDUO_ADMIN_WORKSPACE: "acme" } })).toBeNull();
  });
  it("requires complete valid hosted configuration before opting into portal membership", () => {
    const env = { VIETDUO_ADMIN_URL: "https://admin.example.test", VIETDUO_ADMIN_WORKSPACE: "acme", VIETDUO_PUBLIC_URL: "https://acme.example.test" };
    expect(hostedWorkspaceConfiguration(env)?.portalMembership).toBe(false);
    expect(hostedWorkspaceConfiguration({ ...env, VIETDUO_ADMIN_MEMBERSHIP: "portal" })?.portalMembership).toBe(true);
    expect(hostedWorkspaceConfiguration({ ...env, VIETDUO_ADMIN_MEMBERSHIP: "local" })?.portalMembership).toBe(false);
    for (const patch of [{ VIETDUO_ADMIN_URL: "" }, { VIETDUO_PUBLIC_URL: "http://acme.example.test" }, { VIETDUO_ADMIN_WORKSPACE: "" }, { VIETDUO_ADMIN_MEMBERSHIP: "PORTAL" }]) {
      expect(hostedWorkspaceConfiguration({ ...env, VIETDUO_ADMIN_MEMBERSHIP: "portal", ...patch })).toBeNull();
    }
    const dir = mkdtempSync(join(tmpdir(), "vd-workspace-"));
    dirs.push(dir);
    const invalid = { VIETDUO_ADMIN_MEMBERSHIP: "portal" };
    const sessions = new SessionRegistry({ file: join(dir, "sessions.json"), portalMembership: hostedWorkspaceConfiguration(invalid)?.portalMembership === true });
    const issued = sessions.issuePortal({ email: "member@example.test", grant: "g".repeat(43), scopes: ["client"] });
    expect(sessions.authenticate(issued.token)).toBeNull();
  });
  it("is always the open-source edition, and never entitled to anything, since no licence layer is ever loaded", async () => {
    expect(await loadEnterpriseLayer()).toEqual({ edition: "oss", features: [] });
    expect(await loadEnterpriseLayer({ dir: "/nowhere", licenseKey: "anything" })).toEqual({ edition: "oss", features: [] });
    expect(editionStatus()).toEqual({ edition: "oss", features: [] });
    expect(entitled("whitelabel")).toBe(false);
    expect(entitled("admin")).toBe(false);
    expect(describeEdition(editionStatus())).toBe("vietduo open-source edition");
    expect(licenseWarning(editionStatus())).toBeNull();
    expect(editionForMembers(editionStatus())).toEqual({ edition: "oss", features: [] });
  });
});
