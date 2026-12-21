// VietDuo: with no VietDuo Cloud (CLOUD_FEATURES_ENABLED off) publish_page can't make a public link and no sign-in can
// help, so it says so and points the bot at the person's own Netlify account; owner-only pages still work.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PublishedPageCard } from "../../shared/published-page.ts";
import { setVietduoFeatures } from "../../src/testing/vietduo-features.ts";
import { FAKE_HOME, fakePagesService } from "../testing/fake-pages.ts";
import { NO_PUBLIC_LINKS_MESSAGE, SIGN_IN_MESSAGE } from "./client.ts";
import { createPublishedPages } from "./service.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "vd-pages-nocloud-"));
  setVietduoFeatures({ cloud: false, updatesConsent: false, grokMove: false });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function setup(home = false) {
  const service = fakePagesService({});
  const work = join(dir, "work");
  mkdirSync(join(work, "site"), { recursive: true });
  writeFileSync(join(work, "site", "index.html"), "<!doctype html><h1>Bake sale</h1>");
  const cards: PublishedPageCard[] = [];
  const pages = createPublishedPages({ dataDir: join(dir, "data"), cloudHome: home ? FAKE_HOME : null, fetch: (input, init) => service.fetch(input, init),
    pageOrigin: () => "http://127.0.0.1:8799", patch: () => {} });
  const publish = (visibility?: "public" | "owner") => pages.publisher.publish({ botId: "bot-1", threadId: "thread-1", path: "site", title: "Bake sale",
    ...(visibility ? { visibility } : {}), roots: [work], post: (_text: string, card: PublishedPageCard) => { cards.push(card); return `m${cards.length}`; } });
  return { service, cards, publish };
}

describe("publish_page with VietDuo Cloud switched off", () => {
  it("never asks the person to sign in: it publishes nothing and sends the bot to Netlify or an owner-only link", async () => {
    const f = setup();
    const outcome = await f.publish();
    expect(outcome).toEqual({ status: 503, text: NO_PUBLIC_LINKS_MESSAGE });
    expect(outcome.text).not.toBe(SIGN_IN_MESSAGE);
    expect(outcome.text).toMatch(/publish-to-netlify skill/);
    expect(outcome.text).toMatch(/visibility "owner"/);
    expect(outcome.text).toMatch(/Don't ask the person to sign in/);
    expect(f.service.minted).toEqual([]);
    expect(f.cards).toEqual([]);
  });

  it("still publishes an owner-only page on this server", async () => {
    const f = setup();
    const outcome = await f.publish("owner");
    expect(outcome.status).toBe(200);
    expect(f.cards).toEqual([expect.objectContaining({ state: "live", visibility: "owner" })]);
    expect(f.service.minted).toEqual([]);
  });
});
