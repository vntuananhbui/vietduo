import type { CursorState } from "@/components/CursorAvatar";

// The QACI Duo character as finished pictures: src/assets/duo-mascot/<pose>-<px>.webp, square head-and-shoulders crops
// on white, at <px> device pixels. The default bot body shows these instead of the drawn cursor shape, one pose per
// group of mascot states.
const files = import.meta.glob<string>("../assets/duo-mascot/*.webp", { eager: true, query: "?url", import: "default" });
// White masks at the same crops, alpha over the parts a bot's colour repaints (fur, jacket, headphones);
// scripts/assets/duo-mascot-masks.py writes them from the pictures.
const maskFiles = import.meta.glob<string>("../assets/duo-mascot/mask/*.webp", { eager: true, query: "?url", import: "default" });

/** Whether a bot on this body shows the Duo picture: the default body (none saved, or "cursor"). The picture has no
 * drawn face or surface, so the face colour and finish pickers hide for it. */
export function showsDuoPicture(bodyId: string | null | undefined): boolean {
  return !bodyId || bodyId === "cursor";
}

export const DUO_POSES = ["idle", "thinking", "working", "success", "waiting", "apologetic"] as const;
export type DuoPose = (typeof DUO_POSES)[number];

export interface DuoPoseImage { pose: string; px: number; url: string }

const poseImages = (found: Record<string, string>): readonly DuoPoseImage[] =>
  Object.entries(found)
    .flatMap(([path, url]) => {
      const match = /\/([a-z]+)-(\d+)\.webp$/.exec(path);
      return match ? [{ pose: match[1]!, px: Number(match[2]), url }] : [];
    })
    .sort((a, b) => a.px - b.px);

export const DUO_POSE_IMAGES = poseImages(files);
export const DUO_MASK_IMAGES = poseImages(maskFiles);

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

/** The mask matching `duoMascotImage` for the same arguments, or null when there is none. */
export function duoMascotMask(state: string | null | undefined, size: number, density: number): string | null {
  return duoMascotImage(state, size, density, DUO_MASK_IMAGES);
}

/** How much white to lay under a bot's colour on the mask before blending it in: the picture's navy is dark, so a
 * light colour (yellow, orange, cyan) would come out brown without it; dark colours need none. 0 to 0.6. */
export function duoTintLift(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return 0;
  const n = Number.parseInt(match[1]!, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return Math.round(Math.min(0.6, Math.max(0, (luminance - 0.2) * 1.2)) * 100) / 100;
}
