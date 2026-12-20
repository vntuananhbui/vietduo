import {
  forwardRef,
  memo,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { avatarMarks, type AvatarKind } from "@/lib/avatar-marks";
import { CHROME_EYES, CHROME_GRADIENT, DUO_COLORS, type DuoColor, type DuoMotion, type DuoState } from "@/lib/mascot";
import { CursorAvatar, type CursorAvatarHandle } from "./CursorAvatar";
import { ACTIVE_STATES } from "./mascot-motion";
import { usePrefersReducedMotion } from "./mascot-clock";
import { MOTION_FACE, useBeatState } from "./mascot-beat";
import { avatarCropRadius, botAvatarProfile, clampAvatarFocus, clampAvatarZoom, mascotBodyColorSchema, mascotFaceInk, mascotMaterialSchema, type BotAvatarCrop, type MascotFaceColor, type MascotMaterial } from "../../shared/bot-avatar";
import { MASCOT_BODIES, botMascotBody } from "../../shared/mascot-bodies";
import { isCarvedBody, type BotBodyId } from "../../shared/bot-body";
import { engineBody } from "../../shared/object-bodies";
import { useFestivalDress, wornBody } from "@/lib/festival-dress";
import { t } from "@/lib/i18n";
import { CarvedAvatar, vivid } from "./CarvedAvatar";
import { ObjectAvatar } from "./ObjectAvatar";
import { duoMascotImage, duoPoseFor, showsDuoPicture } from "@/lib/duo-mascot";

export const EYE_SCALE = 1.12;
export const MOUTH_WEIGHT = 11;

const POINTER_GAZE = { forward: 1, authored: 0.25 };

function mix(hex: string, toward: string, t: number): string {
  const a = Number.parseInt(hex.slice(1), 16);
  const b = Number.parseInt(toward.slice(1), 16);
  const channel = (shift: number) => {
    const va = (a >> shift) & 0xff;
    const vb = (b >> shift) & 0xff;
    return Math.round(va + (vb - va) * t);
  };
  return `#${[channel(16), channel(8), channel(0)]
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("")}`;
}

const gradientFor = (color: DuoColor, custom?: string): [string, string, string] => {
  if (!custom && color === "chrome") return CHROME_GRADIENT;
  const fill = custom ?? DUO_COLORS[color] ?? DUO_COLORS.green;
  return [mix(fill, "#ffffff", 0.55), fill, mix(fill, "#000000", 0.42)];
};

/** A bot's own body colour when it picked one, else undefined. */
const customFill = (value: unknown): string | undefined => mascotBodyColorSchema.safeParse(value).data;

const roomGradients = new Map<DuoColor, [string, string, string]>();

/** One array per colour, so a memoised mascot drawn with it does not draw again. */
export function roomAvatarGradient(color: DuoColor): [string, string, string] {
  let gradient = roomGradients.get(color);
  if (!gradient) {
    const fill = `var(--identity-${color})`;
    roomGradients.set(color, (gradient = [`color-mix(in srgb, ${fill} 82%, #ffffff)`, fill, `color-mix(in srgb, ${fill} 82%, #000000)`]));
  }
  return gradient;
}

export type DuoAvatarHandle = CursorAvatarHandle;

export type DuoAvatarProps = {
  color: DuoColor;
  state?: DuoState;
  expression?: number;
  size?: number;
  label?: string;
  motion?: DuoMotion;
  motionKey?: number;
  turn?: number;
  gaze?: { x?: number; y?: number };
  glance?: { x?: number; y?: number };
  spring?: number;
  eyeScale?: number;
  showMouth?: boolean;
  mouthStroke?: number;
  forward?: boolean;
  lookAround?: number;
  trackPointer?: boolean;
  /** Left out, the mascot moves only while its state is an activity or a beat plays; at rest it holds still until the pointer comes near. */
  animated?: boolean;
  bodyId?: BotBodyId;
  gradient?: [string, string, string];
  faceColor?: MascotFaceColor | null;
  /** A custom `#rrggbb` body colour; it wins over `color` for the body only. */
  bodyColor?: string | null;
  /** The finish (matte, metallic or fluffy fur) of a body the engine draws (the shapes and objects); festival bodies stay flat. A flat cursor keeps its gradient renderer, and a finish moves it onto the engine. */
  material?: MascotMaterial | null;
  /** Whose face this is; a decorative mascot has none. */
  kind?: AvatarKind;
};

function DuoAvatarComponent(props: DuoAvatarProps, ref: React.Ref<DuoAvatarHandle>) {
  const { bodyId, color, size, state, motion, motionKey, gaze, trackPointer, animated, label, kind } = props;
  if (isCarvedBody(bodyId)) {
    return (
      <CarvedAvatar
        ref={ref}
        body={bodyId}
        color={color}
        faceColor={props.faceColor}
        size={size}
        state={state}
        motion={motion}
        motionKey={motionKey}
        gaze={gaze}
        trackPointer={trackPointer}
        animated={animated}
        label={label}
        kind={kind}
      />
    );
  }
  const definition = engineBody(bodyId);
  const material = mascotMaterialSchema.safeParse(props.material).data;
  // The default body is the QACI Duo character picture, whatever finish was saved for it.
  const flatCursor = showsDuoPicture(bodyId);
  if (definition && !flatCursor) {
    return (
      <ObjectAvatar
        definition={definition}
        fill={customFill(props.bodyColor) ?? vivid(DUO_COLORS[color] ?? DUO_COLORS.green)}
        material={material}
        faceColor={props.faceColor}
        size={size}
        state={state}
        trackPointer={trackPointer}
        animated={animated}
        label={label}
        kind={kind}
      />
    );
  }
  return <GradientAvatar ref={ref} {...props} />;
}

/** Every bot on the default body with no picture of its own: the QACI Duo character in the pose for its state, framed
 * in a ring of the bot's colour (or its custom body tint) so bots stay distinguishable. Replaces CursorAvatar's drawn
 * triangle body and face for this case; it does not touch CursorAvatar (other bodies still use it). Its ref keeps the
 * same blink/spin/setExpression shape so a caller holding a `DuoAvatarHandle` still compiles; blink and spin play as
 * a brief Web Animations API tween on the mark itself (skipped under prefers-reduced-motion) since there is no face
 * or body to animate. */
function MascotPictureAvatarComponent(
  { size, picture, pose, gradient, state, animated, label }: {
    size: number;
    picture: string;
    pose?: string | null;
    gradient: [string, string, string];
    state: DuoState;
    animated?: boolean;
    label?: string | null;
  },
  ref: React.Ref<CursorAvatarHandle>,
) {
  // Same prefix CursorAvatar's own `uid` uses, so dom-diffing tests that fold a React useId down to a placeholder
  // (matching the trailing `r<id>`) still normalise this one the same way.
  const reactId = useId();
  const uid = "mascot" + reactId.replace(/[^a-zA-Z0-9]/g, "");
  const node = useRef<SVGSVGElement | null>(null);
  const reduced = usePrefersReducedMotion();
  useImperativeHandle(ref, () => ({
    blink: () => { if (!reduced) node.current?.animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 260, easing: "ease-in-out" }); },
    spin: (durationMs = 700) => { if (!reduced) node.current?.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: durationMs, easing: "ease-in-out" }); },
    setExpression: () => {},
  }));
  const live = !reduced && (animated ?? ACTIVE_STATES.has(state));
  const ring = Math.max(1.5, size * 0.05);
  const inner = size / 2 - ring;
  return (
    <svg
      ref={node}
      width={`${size}px`}
      height={`${size}px`}
      viewBox={`0 0 ${size} ${size}`}
      data-mascot-picture=""
      data-avatar-live={live ? "" : undefined}
      role={label ? "img" : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={`${uid}-grad`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={gradient[0]} />
          <stop offset="55%" stopColor={gradient[1]} />
          <stop offset="100%" stopColor={gradient[2]} />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <circle cx={size / 2} cy={size / 2} r={inner} />
        </clipPath>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${uid}-grad)`} />
      <circle cx={size / 2} cy={size / 2} r={inner} fill="#ffffff" />
      <image href={picture} x={ring} y={ring} width={inner * 2} height={inner * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${uid}-clip)`} data-duo-pose={pose ?? undefined} />
    </svg>
  );
}
const MascotPictureAvatar = forwardRef(MascotPictureAvatarComponent);

function GradientAvatarComponent(
  {
    color,
    state = "idle",
    expression,
    size = 44,
    label,
    motion = "none",
    motionKey = 0,
    turn,
    gaze,
    glance,
    spring,
    eyeScale,
    showMouth,
    mouthStroke,
    forward = true,
    lookAround,
    trackPointer = true,
    animated,
    bodyId,
    gradient,
    faceColor,
    bodyColor,
    kind,
  }: DuoAvatarProps,
  ref: React.Ref<DuoAvatarHandle>,
) {
  const silhouette = MASCOT_BODIES[botMascotBody(bodyId)];
  const custom = customFill(bodyColor);
  const chrome = color === "chrome" && !custom;
  const paint = custom ? gradientFor(color, custom) : gradient ?? gradientFor(color);
  const faceInk = mascotFaceInk(faceColor);
  const inner = useRef<CursorAvatarHandle>(null);
  useImperativeHandle(ref, () => ({
    blink: () => inner.current?.blink(),
    spin: (durationMs?: number) => inner.current?.spin(durationMs),
    setExpression: (index: number) => inner.current?.setExpression(index),
  }));

  const motionState = useBeatState(motion, motionKey, animated);
  // The default body wears the QACI Duo character (in its colour's ring, or its custom tint's) in the pose for its
  // state, instead of the drawn cursor/triangle shape.
  const shownState = motionState ?? state;
  const picture = silhouette.id === "cursor" ? duoMascotImage(shownState, size, globalThis.devicePixelRatio ?? 1) : null;
  const pose = picture ? duoPoseFor(shownState) : null;
  useEffect(() => {
    if (motion === "none" || animated === false) return;
    const beat = MOTION_FACE[motion];
    if (beat?.blink) inner.current?.blink();
    if (beat?.spin) inner.current?.spin(beat.spin);
  }, [motion, motionKey, animated]);

  const live = animated ?? (ACTIVE_STATES.has(state) || motionState !== null);
  return (
    <span
      {...avatarMarks(kind, "mascot")}
      className="inline-flex shrink-0"
    >
      {picture ? (
        <MascotPictureAvatar ref={inner} size={size} picture={picture} pose={pose} gradient={paint} state={motionState ?? state} animated={live} label={label ?? null} />
      ) : (
        <CursorAvatar
          ref={inner}
          state={motionState ?? state}
          expression={expression}
          size={size}
          silhouette={silhouette}
          gradient={paint}
          picture={null}
          eyeColor={faceInk ?? (chrome ? CHROME_EYES : undefined)}
          title={label ?? null}
          lookAround={lookAround ?? (forward ? 0 : 1)}
          gaze={gaze}
          glance={glance}
          turn={turn}
          spring={spring}
          eyeScale={eyeScale}
          showMouth={showMouth}
          mouthStroke={mouthStroke}
          resting={!live}
          pointerGaze={trackPointer ? (forward ? POINTER_GAZE.forward : POINTER_GAZE.authored) : 0}
        />
      )}
    </span>
  );
}

const GradientAvatar = forwardRef(GradientAvatarComponent);

export const DuoAvatar = memo(forwardRef(DuoAvatarComponent));

export type BotAvatarProps = Omit<DuoAvatarProps, "color" | "gradient"> & {
  readable?: boolean;
  bot: {
    name?: string;
    color: DuoColor;
    avatarUrl?: string | null;
    avatarCrop?: BotAvatarCrop;
    avatarZoom?: number;
    avatarFocusX?: number;
    avatarFocusY?: number;
    mascotBody?: BotBodyId | null;
    mascotFaceColor?: MascotFaceColor | null;
    mascotBodyColor?: string | null;
    mascotMaterial?: MascotMaterial | null;
  };
};

export type BotAvatarOutcome = "flatImage" | "gradientMascot";

/** Mirrored name for name by resolveBotAvatarOutcome in ios/Sources/CompanionCore/BotAvatarRendering.swift. */
export function resolveBotAvatarOutcome(params: {
  avatarCrop: BotAvatarCrop;
  hasUrl: boolean;
  imageFailed: boolean;
}): BotAvatarOutcome {
  const { avatarCrop, hasUrl, imageFailed } = params;
  if (!hasUrl) return "gradientMascot";
  if (avatarCrop === "mascot") return "gradientMascot";
  if (imageFailed) return "gradientMascot";
  return "flatImage";
}

export function BotAvatar({ bot, size = 44, label, readable = false, ...mascotProps }: BotAvatarProps) {
  const profile = botAvatarProfile(bot);
  const festival = useFestivalDress();
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => setImageFailed(false), [profile.avatarUrl]);

  const outcome = resolveBotAvatarOutcome({
    avatarCrop: profile.avatarCrop,
    hasUrl: Boolean(profile.avatarUrl),
    imageFailed,
  });

  if (outcome !== "flatImage") {
    return (
      <DuoAvatar
        bodyId={wornBody(bot.mascotBody, bot.color, festival) ?? "cursor"}
        {...mascotProps}
        color={bot.color}
        faceColor={bot.mascotFaceColor}
        bodyColor={bot.mascotBodyColor}
        material={bot.mascotMaterial}
        gradient={readable ? roomAvatarGradient(bot.color) : undefined}
        size={size}
        label={label ?? bot.name}
        kind="bot"
      />
    );
  }

  const radius = avatarCropRadius(profile.avatarCrop);
  const zoom = clampAvatarZoom(bot.avatarZoom ?? 1);
  const focusX = clampAvatarFocus(bot.avatarFocusX ?? 0.5);
  const focusY = clampAvatarFocus(bot.avatarFocusY ?? 0.5);
  const origin = `${focusX * 100}% ${focusY * 100}%`;
  return (
    <span
      {...avatarMarks("bot", "picture")}
      data-bot-state={mascotProps.state ?? "idle"}
      className="relative block shrink-0 overflow-hidden bg-raised"
      style={{ width: size, height: size, borderRadius: radius }}
    >
      <img
        src={profile.avatarUrl}
        alt={label ?? (bot.name ? t("avatar.alt", { name: bot.name }) : t("avatar.altFallback"))}
        width={size}
        height={size}
        draggable={false}
        onError={() => setImageFailed(true)}
        className="block size-full max-w-none object-cover"
        style={{
          width: size,
          height: size,
          objectPosition: origin,
          transform: zoom === 1 ? undefined : `scale(${zoom})`,
          transformOrigin: origin,
        }}
      />
    </span>
  );
}

export function InitialsAvatar({
  initials,
  avatarUrl,
  size = 32,
  fallback,
  fontSize,
  className,
}: {
  initials: string;
  avatarUrl?: string;
  size?: number;
  className?: string;
  /** drawn instead of the initials, for a person with no name or email to take them from */
  fallback?: ReactNode;
  fontSize?: number;
}) {
  // A picture that is gone (a restored backup carries the address, not the file) falls back to the initials.
  const [failed, setFailed] = useState<string | null>(null);
  if (avatarUrl && failed !== avatarUrl) {
    return <img {...avatarMarks("person", "picture")} src={avatarUrl} alt="" onError={() => setFailed(avatarUrl)} className={cn("shrink-0 rounded-full object-cover", className)} style={{ width: size, height: size }} />;
  }
  return (
    <div
      {...avatarMarks("person", "initials")}
      className={cn("flex shrink-0 items-center justify-center rounded-full bg-raised text-ink-secondary font-medium", className)}
      style={{ width: size, height: size, fontSize: fontSize ?? size * 0.38 }}
    >
      {fallback ?? initials}
    </div>
  );
}
