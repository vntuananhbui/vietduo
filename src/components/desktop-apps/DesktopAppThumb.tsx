import { useEffect, useState } from "react";

import { readDesktopAppIcon } from "@/lib/desktop-apps";
import { appInitial } from "@/lib/published-apps";

/** A card's picture of a native app: its own OS icon (Finder/Explorer's), read once per key. Until it has loaded, and
 * whenever the file has none, the app's initial, the same fallback the other two app kinds' thumbs use. */
export function DesktopAppThumb({ appKey, name }: { appKey: string; name: string }) {
  const [icon, setIcon] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setIcon(undefined);
    void readDesktopAppIcon(appKey).then((next) => { if (live) setIcon(next); });
    return () => { live = false; };
  }, [appKey]);

  return (
    <div data-app-thumb={icon ? "icon" : "tile"} className="relative flex aspect-[16/10] max-h-[180px] w-full items-center justify-center overflow-hidden bg-inset">
      {icon
        // macOS's own icon lookup never returns more than 32px regardless of the "large" size asked for, so the
        // image is kept close to that native size instead of blowing a soft 32px icon up to the other thumbs' scale.
        ? <img src={icon} alt="" className="size-10 object-contain" />
        : <div aria-hidden="true" className="text-[44px] font-semibold text-ink-tertiary">{appInitial(name)}</div>}
    </div>
  );
}
