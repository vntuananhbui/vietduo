import { useState } from "react";
import { AppWindowMac, FolderOpen, Trash2 } from "lucide-react";

import type { DesktopAppView } from "@/lib/desktop-apps";
import { t } from "@/lib/i18n";
import { relativeTime } from "@/lib/memory";
import { ConfirmDialog } from "../ConfirmDialog";
import { DesktopAppThumb } from "./DesktopAppThumb";

export function DesktopAppCard({ app, onOpen, onReveal, onForget }: {
  app: DesktopAppView;
  onOpen: () => Promise<boolean>;
  onReveal: () => void;
  onForget: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);
  const pill = "inline-block rounded-full max-w-full bg-inset px-2 py-0.5 text-[12px] [overflow-wrap:anywhere]";
  const facts = [app.version ? `v${app.version}` : null, relativeTime(app.addedAt)].filter(Boolean).join(" · ");
  const icon = "ui-icon-button shrink-0 hover:bg-raised hover:text-ink";

  const handleOpen = async () => {
    setOpenFailed(false);
    if (!(await onOpen())) setOpenFailed(true);
  };
  const confirmForget = async () => {
    setForgetting(true);
    await onForget();
    setForgetting(false);
    setConfirming(false);
  };

  return (
    <li data-desktop-app={app.key} data-missing={app.missing} className="flex flex-col overflow-hidden rounded-2xl border border-hairline/40 bg-card">
      <div className="border-b border-hairline/30"><DesktopAppThumb appKey={app.key} name={app.name} /></div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
        <div className="min-w-0">
          <h2 dir="auto" className="truncate text-[15px] font-semibold text-ink" title={app.name}>{app.name}</h2>
          {app.description && <p dir="auto" className="mt-0.5 line-clamp-2 text-[13px] text-ink-secondary">{app.description}</p>}
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            {facts && <span className={`${pill} text-ink-secondary`}>{facts}</span>}
            {app.missing && <span className={`${pill} text-danger`}>{t("desktopApps.card.missing")}</span>}
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          {!app.missing && <button type="button" className="ui-button ui-button-md" onClick={() => void handleOpen()}><AppWindowMac size={14} aria-hidden="true" />{t("desktopApps.card.open")}</button>}
          {!app.missing && <button type="button" className={icon} onClick={onReveal} aria-label={t("desktopApps.card.reveal")} title={t("desktopApps.card.reveal")}><FolderOpen size={16} aria-hidden="true" /></button>}
          <span className="ms-auto flex items-center">
            <button type="button" className={`${icon} hover:text-danger`} onClick={() => setConfirming(true)} aria-label={t("desktopApps.card.forget")} title={t("desktopApps.card.forget")}><Trash2 size={16} aria-hidden="true" /></button>
          </span>
        </div>
        {openFailed && <p role="alert" className="text-[12px] leading-snug text-danger">{t("desktopApps.card.openFailed")}</p>}
      </div>
      <ConfirmDialog
        open={confirming}
        title={t("desktopApps.forget.title", { name: app.name })}
        body={t("desktopApps.forget.body")}
        confirmLabel={t("common.delete")}
        pending={forgetting}
        onCancel={() => { if (!forgetting) setConfirming(false); }}
        onConfirm={() => void confirmForget()}
      />
    </li>
  );
}
