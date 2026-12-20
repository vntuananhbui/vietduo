import { describe, expect, it } from "vitest";

import { buildFeedbackReport, type DevsReportPayload } from "../devs-report.ts";
import type { SendOutcome } from "../devs-report-send.ts";
import type { RequestAuth } from "../request-auth.ts";
import { callRoute } from "./call-route.ts";
import { createFeedbackRoutes, FEEDBACK_PATH } from "./feedback.ts";

const owner: RequestAuth = { kind: "loopback", scopes: ["admin", "client"] };
const GITHUB = `ghp_${"b".repeat(36)}`;
const build = (message: string, contactEmail?: string) => buildFeedbackReport({
  installId: "install-1", appVersion: "1.0.2", platform: "darwin arm64", os: "darwin 25.3.0 arm64", now: Date.UTC(2026, 11, 19),
  message, ...(contactEmail ? { contactEmail } : {}),
}, []);

function route(outcome: SendOutcome, offTheGrid = false) {
  const sent: DevsReportPayload[] = [];
  const handler = createFeedbackRoutes({ build, offTheGrid: () => offTheGrid, send: async (payload) => { sent.push(payload); return outcome; } });
  const post = (body: unknown) => callRoute(handler, { method: "POST", path: FEEDBACK_PATH, body, auth: owner });
  return { sent, post };
}

describe("Send feedback's payload", () => {
  it("is source feedback, with the person's words redacted, a contact when given, and no log or chat", () => {
    const payload = build(`the board is slow, my token ${GITHUB}`, "tom@example.com");
    expect(payload.source).toBe("feedback");
    expect(payload.description).toContain("the board is slow");
    expect(payload.description).not.toContain(GITHUB);
    expect(payload.contactEmail).toBe("tom@example.com");
    expect(payload.diagnostics).toContain("VietDuo feedback");
    expect(payload.diagnostics).toContain("App version: 1.0.2");
    expect(payload.diagnostics).not.toMatch(/Conversation|Server warnings|Language:|Install:/);
  });
});

describe("POST /api/feedback", () => {
  it("sends the feedback and answers with the work item's id", async () => {
    const { sent, post } = route({ ok: true, id: "4512" });
    expect(await post({ message: "  more themes please  " })).toMatchObject({ status: 201, body: { id: "4512" } });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.description).toBe("more themes please");
    expect(sent[0]!.contactEmail).toBeUndefined();
  });

  it("refuses an empty message and sends nothing", async () => {
    const { sent, post } = route({ ok: true, id: "1" });
    expect(await post({ message: "   " })).toMatchObject({ status: 400 });
    expect(sent).toHaveLength(0);
  });

  it("sends nothing while the app is off the grid", async () => {
    const { sent, post } = route({ ok: true, id: "1" }, true);
    expect(await post({ message: "hi" })).toMatchObject({ status: 403 });
    expect(sent).toHaveLength(0);
  });

  it("passes the endpoint's limit, refusal and outage on", async () => {
    expect(await route({ ok: false, retry: true, why: "limited", retryAfterMs: 30_000 }).post({ message: "hi" })).toMatchObject({ status: 429, body: { retryAfter: 30 } });
    expect(await route({ ok: false, retry: false, why: "refused", detail: "too long" }).post({ message: "hi" })).toMatchObject({ status: 400 });
    expect(await route({ ok: false, retry: true, why: "offline" }).post({ message: "hi" })).toMatchObject({ status: 503 });
  });
});
