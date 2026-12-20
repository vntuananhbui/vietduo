import type { CursorState } from "@/components/CursorAvatar";

// The QACI Duo character as finished pictures: src/assets/duo-mascot/<pose>-<px>.webp, square head-and-shoulders crops
// on white, at <px> device pixels. The default bot body shows these instead of the drawn cursor shape, one pose per
// group of mascot states.
const files = import.meta.glob<string>("../assets/duo-mascot/*.webp", { eager: true, query: "?url", import: "default" });

/** Whether a bot on this body shows the Duo picture: the default body (none saved, or "cursor"). The picture has no
 * drawn face or surface, so the face colour and finish pickers hide for it. */
export function showsDuoPicture(bodyId: string | null | undefined): boolean {
  return !bodyId || bodyId === "cursor";
}

export const DUO_POSES = ["idle", "thinking", "working", "success", "waiting", "apologetic"] as const;
export type DuoPose = (typeof DUO_POSES)[number];

export interface DuoPoseImage { pose: string; px: number; url: string }

export const DUO_POSE_IMAGES: readonly DuoPoseImage[] = Object.entries(files)
  .flatMap(([path, url]) => {
    const match = /\/([a-z]+)-(\d+)\.webp$/.exec(path);
    return match ? [{ pose: match[1]!, px: Number(match[2]), url }] : [];
  })
  .sort((a, b) => a.px - b.px);

const POSE_FOR_STATE: Partial<Record<CursorState, DuoPose>> = {
  listening: "thinking",
  thinking: "thinking",
  searching: "thinking",
  curious: "thinking",
  confused: "thinking",
  suspicious: "thinking",
  orbit: "thinking",
  radar: "thinking",
  working: "working",
  progress: "working",
  spawning: "working",
  humming: "working",
  loading: "working",
  dictating: "working",
  writing: "working",
  sending: "working",
  receiving: "working",
  uploading: "working",
  dragging: "working",
  excited: "success",
  happy: "success",
  proud: "success",
  laughing: "success",
  playful: "success",
  celebrate: "success",
  bouncing: "success",
  notifying: "waiting",
  surprised: "waiting",
  alerting: "apologetic",
  angry: "apologetic",
  sad: "apologetic",
  scared: "apologetic",
  shy: "apologetic",
};

/** The pose that shows a mascot state; every state not listed rests on the idle pose. */
export function duoPoseFor(state: string | null | undefined): DuoPose {
  return (state && POSE_FOR_STATE[state as CursorState]) || "idle";
}

/** The smallest picture of the pose with a device pixel for every pixel drawn, or the largest there is; falls back to
 * the idle pose, and to null when there are no pictures at all. */
export function duoMascotImage(state: string | null | undefined, size: number, density: number, images: readonly DuoPoseImage[] = DUO_POSE_IMAGES): string | null {
  const pose = duoPoseFor(state);
  let own = images.filter((image) => image.pose === pose);
  if (!own.length) own = images.filter((image) => image.pose === "idle");
  if (!own.length) return null;
  const wanted = size * Math.max(1, density);
  return (own.find((image) => image.px >= wanted) ?? own.at(-1)!).url;
}
