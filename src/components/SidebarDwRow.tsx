import { memo, type Dispatch, type MouseEvent } from "react";
import { MoreHorizontal } from "lucide-react";

import { cn } from "@/lib/cn";
import type { DwAvatar, DwSkillChip, DwStatus } from "@/lib/dw-sidebar";
import { t } from "@/lib/i18n";
import { stateForBot } from "@/lib/mascot";
import { useShowThreads } from "@/lib/thread-preferences";
import { openBot, type Action, type Bot } from "@/state/store";

import { BotAvatar } from "./Avatar";
import { useVisibleMessages } from "./Sidebar";

export interface SidebarDwRowProps {
  name: string;
  jobTitle: string;
  entry: Bot;
  avatar: DwAvatar;
  status: DwStatus;
  chips: DwSkillChip[];
  more: number;
  selected: boolean;
  dispatch: Dispatch<Action>;
  onMenu?: (button: HTMLButtonElement) => void;
  onContextMenu?: (event: MouseEvent<HTMLDivElement>) => void;
  menuOpen?: boolean;
}

const AVATAR_SIZE = 34;
const CROP_CLASS = { circle: "rounded-full", rounded: "rounded-xl", square: "rounded-md" } as const;

function dwStatusText(status: DwStatus): string {
  if (status.kind === "working") return t("sidebar.dw.status.usingSkill", { title: status.title });
  if (status.kind === "needsYou") return t("sidebar.dw.status.needsYou");
  return "";
}

export const SidebarDwRow = memo(function SidebarDwRow({ name, jobTitle, entry, avatar, status, chips, more, selected, dispatch, onMenu, onContextMenu, menuOpen = false }: SidebarDwRowProps) {
  const showThreads = useShowThreads();
  const visible = useVisibleMessages(entry);
  const open = () => openBot(dispatch, entry, showThreads);
  const statusText = dwStatusText(status);
  const label = [name, jobTitle, statusText, status.kind === "needsYou" ? t("sidebar.dw.needsYouBadge", { count: status.count }) : ""]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="group relative">
    <div
      role="button"
      tabIndex={0}
      data-sidebar-dw-row={name}
      data-sidebar-bot-row={entry.id}
      aria-label={label}
      aria-current={selected ? "page" : undefined}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
      onContextMenu={onContextMenu}
      className={cn(
        "flex w-full cursor-default flex-col gap-1.5 rounded-xl px-2.5 py-2 text-left outline-none",
        "focus-visible:ring-1 focus-visible:ring-accent/60",
        selected ? "bg-raised" : "hover:bg-raised/50",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="relative flex shrink-0">
          {avatar.kind === "image" ? (
            <img
              src={avatar.url}
              alt=""
              aria-hidden="true"
              width={AVATAR_SIZE}
              height={AVATAR_SIZE}
              className={cn("size-[34px] object-cover", CROP_CLASS[avatar.crop])}
            />
          ) : avatar.kind === "emoji" ? (
            <span aria-hidden="true" className="flex size-[34px] items-center justify-center rounded-xl bg-inset text-[18px] leading-none">
              {avatar.emoji}
            </span>
          ) : (
            <BotAvatar bot={entry} label={name} state={stateForBot({ ...entry, messages: visible })} size={AVATAR_SIZE} animated={status.kind === "working"} />
          )}
          {avatar.kind !== "entry" && status.kind === "working" && (
            <span data-testid="dw-working-dot" aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-panel bg-success" />
          )}
          {status.kind === "needsYou" && (
            <span
              data-testid="dw-needs-you-badge"
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex min-w-[17px] items-center justify-center rounded-full border-2 border-panel bg-warning px-1 text-[10px] font-bold leading-[13px] text-panel"
            >
              {status.count}
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold text-ink">{name}</div>
          {jobTitle && <div className="truncate text-[11px] text-ink-tertiary">{jobTitle}</div>}
        </div>
      </div>
      {statusText && (
        <div className={cn("truncate pl-[42px] text-[11px]", status.kind === "needsYou" ? "text-warning" : "text-ink-secondary")}>{statusText}</div>
      )}
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1 pl-[42px]">
          {chips.map((chip) => (
            <span key={chip.label} className="rounded-full border border-hairline bg-inset px-2 py-0.5 text-[11px] text-ink-secondary">
              {chip.count > 1 ? `${chip.label} ×${chip.count}` : chip.label}
            </span>
          ))}
          {more > 0 && (
            <span className="rounded-full border border-hairline bg-inset px-2 py-0.5 text-[11px] text-ink-secondary">
              {t("sidebar.dw.moreSkills", { count: more })}
            </span>
          )}
        </div>
      )}
    </div>
    {onMenu && (
      <button
        type="button"
        aria-label={t("team.actions", { name })}
        title={t("team.actions", { name })}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={(event) => onMenu(event.currentTarget)}
        className="absolute right-1.5 top-1.5 flex size-6 shrink-0 items-center justify-center rounded-[5px] text-ink-tertiary opacity-0 transition-opacity hover:bg-raised hover:text-ink focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus group-hover:opacity-100 group-focus-within:opacity-100 aria-expanded:bg-raised aria-expanded:text-ink aria-expanded:opacity-100 touch:opacity-100"
      >
        <MoreHorizontal size={15} aria-hidden="true" />
      </button>
    )}
    </div>
  );
});
