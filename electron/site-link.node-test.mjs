import assert from "node:assert/strict";
import test from "node:test";

import { parseSiteLink, siteKey, siteLauncherLink, siteLink, siteLinkFromCommandLine, validSiteKey } from "./site-link.mjs";

const KEY = siteKey("pa_some-published-app-id-123");

test("one parser for a published app's link: a 16-hex key, an optional slash, `?window=1` the only query", () => {
  assert.equal(validSiteKey(KEY), true);
  assert.equal(KEY.length, 16);
  assert.match(KEY, /^[a-f0-9]{16}$/);
  assert.deepEqual(parseSiteLink(siteLink(KEY)), { key: KEY, window: false });
  assert.deepEqual(parseSiteLink(siteLauncherLink(KEY)), { key: KEY, window: true });
  assert.deepEqual(parseSiteLink(` VietDuo://SITE/${KEY}/ `), { key: KEY, window: false });
  assert.deepEqual(parseSiteLink(`vietduo://site/${KEY}/?window=1`), { key: KEY, window: true });
  for (const link of ["vietduo://site/notes", "vietduo://site/abcd", `vietduo://site/${KEY}x`, `vietduo://site/${KEY}?window=0`,
    `vietduo://site/${KEY}?window=1&x=2`, `vietduo://site/${KEY}#window=1`, `vietduo://site/../${KEY}`, `vietduo://app/${KEY}`,
    `https://example.com/site/${KEY}`, `vietduo://site/${KEY}`.padEnd(300, "/"), 7, null]) assert.equal(parseSiteLink(link), null, String(link));
  assert.throws(() => siteLink("not-a-key"));
  assert.deepEqual(siteLinkFromCommandLine(["/Applications/VietDuo.app", "--flag", siteLauncherLink(KEY)]), { key: KEY, window: true });
  assert.equal(siteLinkFromCommandLine(["exe"]), null);
});

test("the key depends only on the id, never on its length or character set", () => {
  assert.equal(siteKey("same-id"), siteKey("same-id"));
  assert.notEqual(siteKey("id-one"), siteKey("id-two"));
  assert.equal(validSiteKey(siteKey("x".repeat(500))), true);
  assert.equal(validSiteKey(siteKey("")), true);
});
