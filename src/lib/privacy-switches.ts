// The privacy switches Settings changes, in the server's config.json `privacy`, which @devs, the engines and the
// server's own check-in read. Share usage data has no switch of its own any more; a choice kept earlier still counts.
import type { PrivacyConfig } from "../../shared/privacy";
import type { ConfigStatus } from "@/state/config-status";
import { api } from "@/state/api";

async function savePrivacy(privacy: PrivacyConfig): Promise<ConfigStatus> {
  return api<ConfigStatus>("/api/config", { method: "PUT", body: JSON.stringify({ privacy }), signal: AbortSignal.timeout(10_000) });
}

export const saveDailyCheckin = (on: boolean): Promise<ConfigStatus> => savePrivacy({ dailyCheckin: on });

/** Off the grid leaves both detailed choices as they are, so turning it off again brings them back. */
export const saveOffTheGrid = (on: boolean): Promise<ConfigStatus> => savePrivacy({ offTheGrid: on });
