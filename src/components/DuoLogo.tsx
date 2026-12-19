import duoMarkUrl from "@/assets/avatar/vietduo-mark.png";

/** The VietDuo mark: the three-mascot robot team from the product logo, cropped square and transparent. */
export function DuoMark({ size = 24, className }: { size?: number; className?: string }) {
  return <img src={duoMarkUrl} alt="" width={size} height={size} className={`object-contain ${className ?? ""}`} />;
}

export function DuoLogo() {
  return (
    <span className="flex items-center gap-2.5" data-dw-logo="">
      <DuoMark size={34} />
      <span className="text-[20px] font-semibold tracking-[-0.015em] text-ink">Viet<span style={{ color: "#F97316" }}>Duo</span></span>
    </span>
  );
}
