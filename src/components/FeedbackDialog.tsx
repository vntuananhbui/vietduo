import { useEffect, useRef, useState } from "react";

import { productName } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { ApiError, api } from "@/state/api";

/** Send feedback's form: what the person wrote, and an address if they want an answer, go to POST /api/feedback, which
 * files it with the VietDuo team as a Task. Nothing else from the app goes with it besides its version and OS. */
export const FEEDBACK_PATH = "/api/feedback";
const MAX_MESSAGE = 5_000;

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; id: string } | { kind: "failed"; text: string };

export function feedbackErrorText(error: unknown): string {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 403) return t("feedback.error.offTheGrid");
  if (status === 429) return t("feedback.error.limited");
  if (status === 400) return t("feedback.error.refused");
  return t("feedback.error.offline");
}

export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setStatus({ kind: "idle" });
    fieldRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const sending = status.kind === "sending";
  const send = async () => {
    const text = message.trim();
    if (!text || sending) return;
    setStatus({ kind: "sending" });
    try {
      const answer = await api<{ id: string }>(FEEDBACK_PATH, { method: "POST", body: JSON.stringify({ message: text, ...(email.trim() ? { contactEmail: email.trim() } : {}) }) });
      setStatus({ kind: "sent", id: answer.id });
      setMessage("");
    } catch (error) {
      setStatus({ kind: "failed", text: feedbackErrorText(error) });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="feedback-dialog-title" data-feedback-dialog=""
        className="w-full max-w-[440px] rounded-2xl border border-hairline/50 bg-panel p-6 shadow-2xl">
        <h2 id="feedback-dialog-title" className="text-[17px] font-semibold text-ink">{t("feedback.title")}</h2>
        {status.kind === "sent" ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-secondary" data-feedback-sent="">{t("feedback.sent", { app: productName() })}</p>
        ) : (
          <>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{t("feedback.intro", { app: productName() })}</p>
            <textarea ref={fieldRef} value={message} maxLength={MAX_MESSAGE} rows={6} disabled={sending}
              aria-label={t("feedback.messageLabel")} placeholder={t("feedback.placeholder")}
              onChange={(event) => setMessage(event.target.value)}
              className="mt-3 w-full resize-none rounded-lg border border-hairline bg-app px-3 py-2 text-[13px] leading-5 text-ink placeholder:text-ink-tertiary focus:outline-none focus-visible:outline-2 focus-visible:outline-focus" />
            <input type="email" value={email} disabled={sending} aria-label={t("feedback.emailLabel")} placeholder={t("feedback.emailPlaceholder")}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-lg border border-hairline bg-app px-3 py-2 text-[13px] text-ink placeholder:text-ink-tertiary focus:outline-none focus-visible:outline-2 focus-visible:outline-focus" />
            <p className="mt-2 text-[12px] text-ink-tertiary">{t("feedback.privacy")}</p>
            {status.kind === "failed" && <p role="alert" className="mt-2 text-[13px] text-danger">{status.text}</p>}
          </>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="ui-button" onClick={onClose}>{t(status.kind === "sent" ? "common.close" : "common.cancel")}</button>
          {status.kind !== "sent" && (
            <button type="button" className="ui-button ui-button-primary" disabled={!message.trim() || sending} onClick={() => void send()}>
              {t(sending ? "feedback.sending" : "feedback.send")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
