import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { json, readBody } from "../harness/http.ts";
import { requiredScope, serviceAllowed, type RequestAuth } from "../request-auth.ts";
import { registerSeatSources } from "../license-seats.ts";
import { LICENSE_PATH, licenseRoutes, resetLicenseRouteForTests } from "./license.ts";
import { dispatchRoutes, ROUTES } from "./table.ts";

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  resetLicenseRouteForTests();
  registerSeatSources(null);
});

async function serve(auth: RequestAuth): Promise<string> {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const handled = await dispatchRoutes(ROUTES, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody });
    if (!handled) json(res, 404, {});
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const session = (scopes: ("admin" | "client")[]): RequestAuth =>
  ({ kind: "session", via: "bearer", scopes, session: {} as never });

describe("GET /api/license", () => {
  it("is listed with the other routes, needs the admin scope, and is never open to a bot shell", () => {
    expect(ROUTES).toContain(licenseRoutes);
    expect(requiredScope("GET", LICENSE_PATH)).toBe("admin");
    expect(serviceAllowed("GET", LICENSE_PATH)).toBe(false);
  });

  it("answers an unlicensed server: not valid, nothing held, since this build never loads a licence", async () => {
    const base = await serve({ kind: "loopback", scopes: ["admin", "client"] });
    expect(await (await fetch(`${base}/api/license`)).json()).toEqual({
      valid: false, source: null, customer: null, plan: null, seats: null, features: [],
      expiresAt: null, expiresInDays: null, graceEndsAt: null, graceDaysLeft: null, notice: null,
      seatsUsed: null, seatDomains: [], tenants: null, tenantsUsed: null, files: false, connected: false, shown: false,
    });
    expect((await fetch(`${base}/api/license`, { method: "POST" })).status).toBe(405);

    const admin = await serve(session(["admin", "client"]));
    expect((await fetch(`${admin}/api/license`)).status).toBe(200);
  });

  it("refuses a bot shell on a shared server and a chat-only session", async () => {
    for (const auth of [{ kind: "loopback", scopes: ["client"], trust: "service" } as RequestAuth, session(["client"])]) {
      const base = await serve(auth);
      const response = await fetch(`${base}/api/license`);
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain("valid");
    }
  });
});
