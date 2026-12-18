import { Compass } from "lucide-react";

import { dwEntryBot, dwMemberOrder, dwMemberStatus, isDwSection } from "@/lib/dw-sidebar";
import { t } from "@/lib/i18n";
import { stateForBot } from "@/lib/mascot";
import { useShowThreads } from "@/lib/thread-preferences";
import { cn } from "@/lib/cn";
import { openBot, visibleMessages, type AppState, type Bot } from "@/state/store";
import { sameFields, sameItems, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { sidebarBotStatus } from "../SidebarBotActivity";
import { BotAvatar } from "../Avatar";
import { Card } from "./rows";

const NO_QUEUED: AppState["pendingQueued"] = {};

/** `pendingQueued` scoped to just this section's members, so another bot's own turn never touches it. */
function membersPendingQueued(members: readonly Bot[], pendingQueued: AppState["pendingQueued"]): AppState["pendingQueued"] {
  let scoped: Record<string, AppState["pendingQueued"][string]> | null = null;
  for (const member of members) for (const threadId of [member.threadId, ...(member.tasks ?? []).map((task) => task.threadId)]) {
    const entries = pendingQueued[threadId];
    if (entries?.length) (scoped ??= {})[threadId] = entries;
  }
  return scoped ?? NO_QUEUED;
}

function memberStatusText(member: Bot, pendingQueued: Record<string, unknown[]>): string {
  const { waiting, working } = sidebarBotStatus(member, pendingQueued);
  const label = dwMemberStatus({ waiting, working });
  if (label === "needsYou") return t("sidebar.preview.waiting");
  if (label === "working") return t("chat.activity.working");
  return t("botPanel.members.idle");
}

export function MembersCard({ bot }: { bot: Bot }) {
  const dispatch = useStoreDispatch();
  const showThreads = useShowThreads();
  const section = bot.section?.trim();
  const { members, pendingQueued } = useStoreSelector((state) => {
    const list = section ? state.bots.filter((candidate) => !candidate.hidden && candidate.section?.trim() === section) : [];
    return { members: list, pendingQueued: membersPendingQueued(list, state.pendingQueued) };
  }, (a, b) => sameItems(a.members, b.members) && sameFields(a.pendingQueued, b.pendingQueued));
  if (!members.length || !isDwSection(members)) return null;
  const entry = dwEntryBot(members);
  const ordered = dwMemberOrder(members, entry);

  return (
    <Card label={t("botPanel.members.title")} anchor="members">
      {ordered.map((member) => {
        const open = () => openBot(dispatch, member, showThreads);
        const status = memberStatusText(member, pendingQueued);
        const current = member.id === bot.id;
        const label = [member.name, member.title.trim(), status, member.id === entry.id ? t("botPanel.members.lead") : ""].filter(Boolean).join(" · ");
        return (
          <div
            key={member.id}
            role="button"
            tabIndex={0}
            data-panel-member={member.id}
            aria-label={label}
            aria-current={current ? "page" : undefined}
            onClick={open}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open();
              }
            }}
            className={cn(
              "flex w-full cursor-default items-center gap-2.5 px-3.5 py-[11px] text-left outline-none",
              "focus-visible:ring-1 focus-visible:ring-accent/60",
              current ? "bg-ink/[0.04]" : "hover:bg-ink/[0.03]",
            )}
          >
            <BotAvatar bot={member} state={stateForBot({ ...member, messages: visibleMessages(member) })} size={32} animated={status === t("chat.activity.working")} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[14px] font-medium text-ink">{member.name}</span>
                {member.id === entry.id && (
                  <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-ink/[0.06] px-1.5 py-px text-[10px] font-medium text-ink-secondary">
                    <Compass size={10} aria-hidden="true" />{t("botPanel.members.lead")}
                  </span>
                )}
              </div>
              <div className="truncate text-[13px] text-ink-secondary">{[member.title.trim(), status].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
