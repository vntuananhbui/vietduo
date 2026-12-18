import { afterEach, describe, expect, it } from "vitest";

import type { SignInAllowList } from "./account-signin.ts";
import { registerSeatSources, seatInviteRefusal, seatLimit, seatsInUse } from "./license-seats.ts";
import { createSeatsRoutes } from "./routes/seats.ts";

afterEach(() => {
  registerSeatSources(null);
});

/** The server's sign-in list and sessions, counted by routes/seats.ts as the running server counts them. */
function people(admins: string[], members: string[], sessions: { email?: string; token?: boolean; scopes?: string[] }[] = []) {
  const list: SignInAllowList = { admins, members };
  createSeatsRoutes({ signInList: () => list, sessions: () => sessions as never });
  return list;
}

describe("seats on a server install", () => {
  it("has no limit: this build never loads a licence, so there is never a seats claim to enforce", () => {
    people(["owner@acme.test"], ["a@acme.test", "b@acme.test"]);
    const more = { admins: ["owner@acme.test"], members: ["a@acme.test", "b@acme.test", "c@acme.test"] };
    expect(seatLimit()).toBeNull();
    expect(seatInviteRefusal(more)).toBeNull();
    expect(seatsInUse()).toBe(3);
  });

  it("never refuses an invite, however large the sign-in list grows", () => {
    people(["owner@acme.test"], ["a@acme.test"]);
    expect(seatInviteRefusal({ admins: ["owner@acme.test"], members: ["a@acme.test", "b@acme.test", "c@acme.test", "d@acme.test", "e@acme.test"] })).toBeNull();
  });
});
