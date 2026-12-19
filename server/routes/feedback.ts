// POST /api/feedback: the app's Send feedback form. The person's words (and an address, if they gave one) go to the VietDuo
// team's report endpoint as source "feedback", which the team's gateway files as a Task. Admin scope (request-auth's
// default), so a bot's shell never sends feedback in the person's name. Answers: 201 {id}; 400 {error} for an empty or
// refused message; 403 when the person keeps this app off the grid; 429 {retryAfter} for the endpoint's limit; 503 when
// the endpoint cannot be reached now.
import { FEEDBACK_LIMITS, type DevsReportPayload } from "../devs-report.ts";
import type { SendOutcome } from "../devs-report-send.ts";
import { PASS, type RouteHandler } from "./table.ts";

export const FEEDBACK_PATH = "/api/feedback";

export interface FeedbackRouteDeps {
  build: (message: string, contactEmail?: string) => DevsReportPayload;
  send: (payload: DevsReportPayload) => Promise<SendOutcome>;
  offTheGrid: () => boolean;
}

export function createFeedbackRoutes(deps: FeedbackRouteDeps): RouteHandler {
  return async ({ req, res, path, method, json, readBody }) => {
    if (path !== FEEDBACK_PATH || method !== "POST") return PASS;
    if (deps.offTheGrid()) return json(res, 403, { error: "off-the-grid" });
    const body = await readBody(req, 64 * 1024).catch(() => null) as { message?: unknown; contactEmail?: unknown } | null;
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) return json(res, 400, { error: "empty" });
    if (message.length > FEEDBACK_LIMITS.message) return json(res, 400, { error: "too-long" });
    const contact = typeof body?.contactEmail === "string" && body.contactEmail.trim() ? body.contactEmail.trim() : undefined;
    const outcome = await deps.send(deps.build(message, contact));
    if (outcome.ok) return json(res, 201, { id: outcome.id });
    if (!outcome.retry) return json(res, 400, { error: "refused", detail: outcome.detail });
    if (outcome.why === "limited") return json(res, 429, { error: "limited", ...(outcome.retryAfterMs ? { retryAfter: Math.ceil(outcome.retryAfterMs / 1000) } : {}) });
    return json(res, 503, { error: outcome.why });
  };
}
