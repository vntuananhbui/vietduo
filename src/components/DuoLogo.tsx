import { useId } from "react";

const DW_SHAPE = "M29.5 14.6c0-3.1 3.4-5 6.1-3.4l20.6 12.9c4.6 2.9 4.6 9.6 0 12.5L35.6 49.5c-2.7 1.7-6.1-.3-6.1-3.4z";

/** The VietDuo mark: a person (circle) and their digital worker (the mascot's rounded play shape) overlapping. */
export function DuoMark({ size = 24, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FDBA74" /><stop offset="1" stopColor="#F97316" /></linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#60A5FA" /><stop offset="1" stopColor="#2563EB" /></linearGradient>
        <clipPath id={`${id}c`}><circle cx="23" cy="33" r="15" /></clipPath>
      </defs>
      <circle cx="23" cy="33" r="15" fill={`url(#${id}p)`} />
      <path d={DW_SHAPE} fill={`url(#${id}d)`} />
      <path d={DW_SHAPE} fill="#4C1D95" opacity="0.55" clipPath={`url(#${id}c)`} />
      <circle cx="41.5" cy="28.5" r="2.4" fill="#fff" />
      <circle cx="48" cy="29.5" r="2.4" fill="#fff" />
    </svg>
  );
}

export function DuoLogo() {
  return (
    <span className="flex items-center gap-2.5" data-dw-logo="">
      <DuoMark size={34} />
      <span className="text-[20px] font-semibold tracking-[-0.015em] text-ink"><span className="text-ink-secondary">Viet</span>Duo</span>
    </span>
  );
}
