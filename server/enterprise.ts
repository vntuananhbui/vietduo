// Hook point for the (removed) source-available enterprise layer. VietDuo ships one edition only: the open-source /
// community edition. There is no licence layer to load, no licence file or key to read, and nothing is ever entitled.
// The exported names and shapes below are kept as they were because server/brand.ts, cli.ts, cloud-home.ts, several
// drivers (hermes, opencode-go, codex-account-home) and the API routes still import them.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { LicenseSource } from "./license-source.ts";
import type { RequestAuth } from "./request-auth.ts";
import type { SessionRegistry } from "./sessions.ts";

export interface EditionStatus {
  edition: "oss" | "enterprise";
  /** Enterprise only: who the license was issued to. */
  customer?: string;
  /** Entitlement ids the license grants (sorted). Always empty: this build has none. */
  features: string[];
  /** Enterprise only: ISO date the license stops working, null for perpetual. */
  expiresAt?: string | null;
  /** With an expiry only: whole days until `expiresAt`; zero or negative once the grace period runs. */
  expiresInDays?: number;
  /** Enterprise in its grace period only: when the features stop. */
  graceEndsAt?: string;
  /** Why this is not the enterprise edition although something hinted it should be, or that the key needs renewing. */
  notice?: string;
}

/** The one edition this build ever reports. */
function communityEdition(): EditionStatus {
  return { edition: "oss", features: [] };
}

export interface WorkspaceAccessOptions {
  sessions: SessionRegistry;
  cookieName: string;
  closeSessionStreams(sessionId: string): void;
  entitled(): boolean;
  /** The `chrome-extension://` origins whose copy of VietDuo may redeem an app grant here. */
  extensionOrigins?(): ReadonlySet<string>;
  /** This workspace's description, returned with an app session. */
  environment?(): unknown;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export interface WorkspaceAccess {
  handlePublic(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean>;
  authorize(req: IncomingMessage, auth: RequestAuth): Promise<{ status: 401 | 403 | 503; error: string } | null>;
  revalidate(): Promise<void>;
}

/** Always false: a hosted, admin-managed team workspace was an enterprise-licensed feature, and this build never loads
 * a licence layer. */
export function hostedWorkspaceConfigured(_env: NodeJS.ProcessEnv = process.env): boolean {
  return false;
}

/** A partial setting is never standalone. Pure parsing, kept so a server can still describe where an external admin
 * would be; nothing here ever opens a session through it (createWorkspaceAccess always returns null). */
export function hostedWorkspaceConfiguration(env: NodeJS.ProcessEnv = process.env): { admin: URL; tenant: URL; workspace: string; portalMembership: boolean } | null {
  try {
    const origin = (raw: string | undefined) => {
      if (!raw || raw !== raw.trim()) throw new Error("missing origin");
      const url = new URL(raw);
      if (url.protocol !== "https:" || (raw !== url.origin && raw !== `${url.origin}/`)) throw new Error("invalid origin");
      return url;
    };
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(env.VIETDUO_ADMIN_WORKSPACE ?? "")) return null;
    if (env.VIETDUO_ADMIN_MEMBERSHIP !== undefined && !["local", "portal"].includes(env.VIETDUO_ADMIN_MEMBERSHIP)) return null;
    return { admin: origin(env.VIETDUO_ADMIN_URL), tenant: origin(env.VIETDUO_PUBLIC_URL), workspace: env.VIETDUO_ADMIN_WORKSPACE!, portalMembership: env.VIETDUO_ADMIN_MEMBERSHIP === "portal" };
  } catch { return null; }
}

/** A hosted workspace never issues pairing codes or email sign-in: people come in through the portal. Always local
 * membership in this build, since hostedWorkspaceConfigured() never reports a hosted workspace. */
export function workspaceMembership(env: NodeJS.ProcessEnv = process.env):
  { authority: "local" | "portal"; pairingCodes: boolean; peopleUrl?: string } {
  const hosted = hostedWorkspaceConfiguration(env);
  const pairingCodes = !hostedWorkspaceConfigured(env);
  if (!hosted?.portalMembership) return { authority: "local", pairingCodes };
  const people = new URL("/people", hosted.admin);
  people.search = new URLSearchParams({ workspace: hosted.workspace }).toString();
  return { authority: "portal", pairingCodes, peopleUrl: people.href };
}

/** Only on a dedicated, portal-managed server; never an HTTP setting or a desktop grant. */
export function sharedWorkspaceFullAccessConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VIETDUO_SHARED_WORKSPACE_FULL_ACCESS === "1" && env.VIETDUO_DESKTOP_PARENT !== "1" &&
    hostedWorkspaceConfiguration(env)?.portalMembership === true;
}

/** No layer is ever loaded, so there is nothing to bridge to: the community/default behaviour is no workspace access. */
export function createWorkspaceAccess(_options: Omit<WorkspaceAccessOptions, "entitled">): WorkspaceAccess | null {
  return null;
}

/** Nothing is ever loaded; kept so server/index.ts's startup log and licence-refresh wiring still have something to
 * call. Always resolves to the open-source edition. */
export async function loadEnterpriseLayer(
  _options: { dir?: string; licenseKey?: string; env?: NodeJS.ProcessEnv; serverRoot?: string; dataDir?: string; serverInstall?: boolean } = {},
): Promise<EditionStatus> {
  return communityEdition();
}

/** Never: there is no layer and no licence to re-read. */
export function licenseRefreshWanted(): boolean {
  return false;
}

/** No-op: nothing was ever loaded, so there is nothing to refresh. */
export function refreshLicense(_log: (line: string) => void = (line) => console.warn(line)): Promise<EditionStatus> {
  return Promise.resolve(communityEdition());
}

export function editionStatus(_now: number = Date.now()): EditionStatus {
  return communityEdition();
}

/** The licence as the owner's Settings shows it (GET /api/license): never the key itself. Always "no licence" in this
 * build. */
export interface LicenseState {
  valid: boolean;
  source: LicenseSource | null;
  customer: string | null;
  plan: string | null;
  seats: number | null;
  tenants: number | null;
  features: string[];
  expiresAt: string | null;
  expiresInDays: number | null;
  graceEndsAt: string | null;
  graceDaysLeft: number | null;
  notice: string | null;
}

export function licenseState(_now: number = Date.now()): LicenseState {
  return {
    valid: false, source: null, customer: null, plan: null, seats: null, tenants: null, features: [],
    expiresAt: null, expiresInDays: null, graceEndsAt: null, graceDaysLeft: null, notice: null,
  };
}

/** How many embedded-platform tenants this server may hold. This build has no licence layer, so, like seats, there is no
 * cap: a number no server reaches, so license-tenants.ts never refuses a new tenant. */
export function licensedTenants(_now: number = Date.now()): number | null {
  return Number.MAX_SAFE_INTEGER;
}

/** Whether this server reads licence files: never, in this build. */
export function licenseFilesUsed(): boolean {
  return false;
}

/** No licence is ever accepted, so no proof is ever recognised. */
export function licenseProofMatch(_proof: string | undefined): "in-force" | "accepted" | null {
  return null;
}

/** Whether this server has, or has had since it started, a licence on offer: never, in this build. */
export function licenseEverOffered(): boolean {
  return false;
}

/** No countdown, grace date or operator notice for a non-admin session. */
export function editionForMembers(status: EditionStatus): EditionStatus {
  const { expiresInDays: _days, graceEndsAt: _grace, notice: _notice, ...shared } = status;
  return shared;
}

/** Never: this build has no licence that could near or pass expiry. */
export function licenseWarning(_status: EditionStatus): string | null {
  return null;
}

export function describeEdition(_status: EditionStatus): string {
  return "vietduo open-source edition";
}

/** The edition as Settings shows it: this build never has a licence block to show. */
export function editionForSettings(status: EditionStatus): { edition: EditionStatus["edition"]; features: string[] } {
  return { edition: status.edition, features: status.features };
}

/** Core feature gates ask only this; this build is never entitled to anything. */
export function entitled(_feature: string, _now: number = Date.now()): boolean {
  return false;
}
