import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";
import { showsDuoPicture } from "@/lib/duo-mascot";
import { MASCOT_FACE_COLORS } from "../../shared/bot-avatar";
import type { AvatarPatch } from "./avatar-editing";
import { Segmented } from "./bot-panel/rows";

/** The colour of a drawn face; the default body shows the Duo picture, which has none, so the row hides for it. */
export function MascotFaceColorPicker({ bot, disabled, onPatch }: {
  bot: Bot;
  disabled: boolean;
  onPatch: (patch: AvatarPatch) => void;
}) {
  if (showsDuoPicture(bot.mascotBody)) return null;
  return (
    <div className="mt-3">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[12px] text-ink-secondary">
        <span>{t("botIdentity.faceColor")}</span>
        {!bot.mascotFaceColor && <span className="text-ink-tertiary">{t("botIdentity.faceColor.default")}</span>}
      </div>
      <Segmented
        attr="data-avatar-face-color"
        label={t("botIdentity.faceColor")}
        value={bot.mascotFaceColor}
        onChange={(mascotFaceColor) => onPatch({ mascotFaceColor })}
        options={MASCOT_FACE_COLORS.map((value) => ({ value, label: t(`botIdentity.faceColor.${value}`), disabled }))}
      />
    </div>
  );
}
