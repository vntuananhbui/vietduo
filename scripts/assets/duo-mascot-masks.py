"""Write src/assets/duo-mascot/mask/<pose>-<px>.webp from the Duo pictures beside it.

Each mask is white, its alpha marking the blue of the character (fur, jacket, headphones): the parts a bot's colour
repaints. Face, shirt, tie and badges stay out. Run after replacing the pictures:
    python3 scripts/assets/duo-mascot-masks.py
Needs Pillow and NumPy.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / "src" / "assets" / "duo-mascot"


def ramp(x, lo, hi):
    return np.clip((x - lo) / (hi - lo), 0, 1)


def mask_of(picture: Image.Image) -> Image.Image:
    hsv = np.asarray(picture.convert("RGB").convert("HSV")).astype(np.float32)
    hue, sat = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255
    alpha = ramp(hue, 195, 210) * (1 - ramp(hue, 255, 270)) * ramp(sat, 0.18, 0.35)
    soft = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    out = Image.new("RGBA", picture.size, (255, 255, 255, 0))
    out.putalpha(soft)
    return out


def main() -> None:
    (ROOT / "mask").mkdir(exist_ok=True)
    for path in sorted(ROOT.glob("*.webp")):
        mask_of(Image.open(path)).save(ROOT / "mask" / path.name, "WEBP", lossless=True)
        print("mask", path.name)


if __name__ == "__main__":
    main()
