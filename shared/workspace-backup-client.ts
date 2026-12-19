// Exact app-owned browser state that belongs in an encrypted full backup.
// Never include cookies, authentication tokens, connection caches or unknown keys.
export const WORKSPACE_BACKUP_CLIENT_KEYS = [
  "vd-drafts",
  "vd-draft-attachments",
  "vd-draft-send-ids",
  "vd-draft-channel-modes",
  "vd-skin",
  "vd-show-threads",
  "vd-show-run-card",
  "vd-send-key",
  "vd-color-user-bubbles",
  "vd-chat-width",
  "vietduo.sidebarDensity",
  "vietduo.sidebarToolsLayout",
  "vietduo.sidebarCollapsedSections.v1",
  "vietduo.sidebarSectionOrder.v1",
  "vd-analytics-opt-out",
  "vietduo.remote-voice.v1",
] as const;

export type WorkspaceBackupClientState = Partial<Record<(typeof WORKSPACE_BACKUP_CLIENT_KEYS)[number], string>>;
