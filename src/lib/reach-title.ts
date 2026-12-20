import { CLOUD_FEATURES_ENABLED } from "@/lib/vietduo-features";

/** VietDuo: Settings → Devices' "How your phone reaches this computer" section, and its lines. Without a phone app or
 * VietDuo Relay (src/lib/vietduo-features.ts) it is only how other devices reach this computer, so no line names a phone. */
export const reachTitle = () => CLOUD_FEATURES_ENABLED ? "phone.reach.title" as const : "remote.title" as const;
export const reachFoldLine = () => CLOUD_FEATURES_ENABLED ? "phone.reach.offAdding" as const : "remote.reach.offAdding" as const;
export const reachAwakeLine = () => CLOUD_FEATURES_ENABLED ? "phone.reach.awakeLine" as const : "remote.reach.awakeLine" as const;
export const reachAwakeNeedsRoute = () => CLOUD_FEATURES_ENABLED ? "remote.keepAwakeNeedsRoute" as const : "remote.reach.awakeNeedsRoute" as const;
