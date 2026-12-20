import { useState } from "react";
import { Tent } from "lucide-react";
import { t } from "@/lib/i18n";
import { saveDailyCheckin, saveOffTheGrid } from "@/lib/privacy-switches";
import { useOwnerOrAdmin } from "@/lib/use-owner-or-admin";
import { useStoreDispatch, useStoreSelector, sameFields } from "@/state/store-select";
import { SettingRow, Switch } from "./SettingsPrimitives";

const Failed = () => <span role="alert" className="text-danger">{t("settings.privacy.failed")}</span>;

/** "Off the grid": the server's, over both detailed switches, changed by whoever may change its settings. */
export function OffTheGridRow() {
  const canSave = useOwnerOrAdmin() === true;
  const { on, forced } = useStoreSelector((s) => ({ on: s.config?.privacy?.offTheGrid === true, forced: Boolean(s.config?.privacy?.offTheGridForcedBy) }), sameFields);
  const dispatch = useStoreDispatch();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const held = forced ? t("settings.privacy.offTheGrid.forced", { variable: "VIETDUO_OFF_THE_GRID=1" }) : !canSave ? t("settings.privacy.offTheGrid.managed") : null;
  return (
    <SettingRow title={t("settings.privacy.offTheGrid.title")} subtitle={t("settings.privacy.offTheGrid.subtitle")} inert={held ?? undefined} inertText={held ?? undefined}
      leading={<span data-off-the-grid="" className="flex size-8 items-center justify-center rounded-full bg-ink/[0.05] text-ink-secondary"><Tent size={17} aria-hidden="true" /></span>}
      message={failed ? <Failed /> : undefined}>
      <Switch checked={on} disabled={busy || Boolean(held)} aria-label={t("settings.privacy.offTheGrid.title")}
        onClick={() => {
          setBusy(true); setFailed(false);
          void saveOffTheGrid(!on).then((config) => dispatch({ type: "configStatus", config }), () => setFailed(true)).finally(() => setBusy(false));
        }} />
    </SettingRow>
  );
}

const useOffTheGrid = () => useStoreSelector((s) => s.config?.privacy?.offTheGrid === true);

/** "Daily check-in": the server's own, changed by whoever may change its settings. */
export function DailyCheckinRow() {
  const canSave = useOwnerOrAdmin() === true;
  const offTheGrid = useOffTheGrid();
  const { on, forced } = useStoreSelector((s) => ({ on: s.config?.privacy?.dailyCheckin !== false, forced: Boolean(s.config?.privacy?.dailyCheckinForcedBy) }), sameFields);
  const dispatch = useStoreDispatch();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!canSave) return null;
  const held = offTheGrid ? t("settings.privacy.offTheGrid.held") : forced ? t("settings.privacy.forced", { variable: "VIETDUO_DAILY_CHECKIN=0" }) : null;
  return (
    <SettingRow title={t("settings.privacy.checkin.title")} subtitle={t("settings.privacy.checkin.subtitle")} inert={held ?? undefined} inertText={held ?? undefined}
      message={failed ? <Failed /> : undefined}>
      <Switch checked={on && !held} disabled={busy || Boolean(held)} aria-label={t("settings.privacy.checkin.title")}
        onClick={() => {
          setBusy(true); setFailed(false);
          void saveDailyCheckin(!on).then((config) => dispatch({ type: "configStatus", config }), () => setFailed(true)).finally(() => setBusy(false));
        }} />
    </SettingRow>
  );
}
