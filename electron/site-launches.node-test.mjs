import assert from "node:assert/strict";
import test from "node:test";

import { createSiteLaunches } from "./site-launches.mjs";
import { siteKey, siteLauncherLink, siteLink } from "./site-link.mjs";

const KEY = siteKey("pa_1");
const KEY2 = siteKey("pa_2");

function launches() {
  const timers = [];
  const queue = createSiteLaunches({ later: (run) => { timers.push(run); } });
  return { queue, timers, tick: () => timers.splice(0).forEach((run) => run()) };
}

test("a launcher's link from open-url, a second launch or the first launch waits for the server, then opens its window", () => {
  const { queue, tick, timers } = launches();
  assert.equal(queue.fromArgs(["exe", siteLauncherLink(KEY)]), true);
  assert.equal(queue.fromUrl(siteLink(KEY)), false);
  assert.equal(queue.fromUrl(siteLauncherLink(KEY)), true);
  assert.deepEqual(queue.pending(), [KEY]);
  let up = false;
  const opened = [];
  queue.attach((key) => { if (!up) return false; opened.push(key); return true; });
  assert.deepEqual(opened, []);
  assert.equal(timers.length, 1);
  tick();
  assert.equal(timers.length, 1);
  up = true;
  tick();
  assert.deepEqual(opened, [KEY]);
  assert.deepEqual(queue.pending(), []);
  assert.equal(queue.fromArgs(["exe", "vietduo://thread/t1?bot=b1"]), false);
  queue.fromUrl(siteLauncherLink(KEY2));
  assert.deepEqual(opened, [KEY, KEY2]);
});

test("the queue never grows past its cap and never repeats a key still pending", () => {
  const { queue } = launches();
  for (let i = 0; i < 30; i += 1) queue.fromUrl(siteLauncherLink(siteKey(`many-${i}`)));
  assert.equal(queue.pending().length, 20);
  queue.fromUrl(siteLauncherLink(KEY));
  queue.fromUrl(siteLauncherLink(KEY));
  assert.equal(queue.pending().filter((key) => key === KEY).length, 0); // the cap was already full
});
