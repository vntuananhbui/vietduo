// VietDuo: every test runs with the VietDuo-only switches on, as upstream's app has them, so upstream's tests keep testing
// upstream's behaviour. A test of the switched-off app sets them with setVietduoFeatures (vietduo-features-off.test.ts).
import { afterEach, vi } from "vitest";

const switches = vi.hoisted(() => ({ cloud: true, updatesConsent: true }));

vi.mock("@/lib/vietduo-features", () => ({
  get CLOUD_FEATURES_ENABLED() { return switches.cloud; },
  get UPDATES_CONSENT_ENABLED() { return switches.updatesConsent; },
}));

export function setVietduoFeatures(next: { cloud: boolean; updatesConsent: boolean }) {
  switches.cloud = next.cloud;
  switches.updatesConsent = next.updatesConsent;
}

afterEach(() => setVietduoFeatures({ cloud: true, updatesConsent: true }));
