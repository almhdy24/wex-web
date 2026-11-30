#!/usr/bin/env python3
"""Google Play feature graphic, 1024x500 PNG, from the brand assets and tokens.

  python3 scripts/make_feature_graphic.py [--tagline "text"] [--out docs/play/feature-graphic-1024x500.png]

- Background: the one allowed gradient (hero, #0A1A33 to #15335F, 135 degrees) from docs/BRAND (wex-app/docs/BRAND.md).
- Logo: wex-app/assets/brand/lockup-white.png, else public/assets/logo-white.png.
- Tagline: only when you pass --tagline (no tagline text is documented in the brand files, so none is invented).
  Arabic needs Pillow built with raqm for shaping and right-to-left; without it the script refuses an Arabic tagline
  instead of printing disconnected letters.
- Font: IBM Plex Sans Arabic (wex-app/assets/fonts, OFL).
- Light work: one 1024x500 image. Run it on a PC or in CI; it is not part of any build.
"""
import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, features

W, H = 1024, 500
INK, HERO_END, SUN = (10, 26, 51), (21, 51, 95), (240, 165, 48)  # tokens: ink-900, hero end, sun-500 (accent)

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT.parent / "wex-app"


def gradient() -> Image.Image:
    """135 degree linear gradient, top-right to bottom-left in RTL terms; computed per pixel diagonal."""
    img = Image.new("RGB", (W, H))
    px = img.load()
    span = W + H
    for y in range(H):
        for x in range(W):
            t = (x + y) / span
            px[x, y] = tuple(round(INK[i] + (HERO_END[i] - INK[i]) * t) for i in range(3))
    return img


def find(*paths: Path) -> Path:
    for p in paths:
        if p.exists():
            return p
    sys.exit("missing brand asset, looked for: " + ", ".join(str(p) for p in paths))


def has_arabic(text: str) -> bool:
    return any("؀" <= ch <= "ۿ" for ch in text)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tagline", default="", help="optional line under the logo (owner-approved text)")
    ap.add_argument("--out", default=str(ROOT / "docs/play/feature-graphic-1024x500.png"))
    args = ap.parse_args()

    img = gradient()
    logo_path = find(APP / "assets/brand/lockup-white.png", ROOT / "public/assets/logo-white.png")
    logo = Image.open(logo_path).convert("RGBA")
    target_w = 520
    logo = logo.resize((target_w, round(logo.height * target_w / logo.width)), Image.LANCZOS)

    tagline = args.tagline.strip()
    block_h = logo.height + (84 if tagline else 0)
    top = (H - block_h) // 2
    img.paste(logo, ((W - logo.width) // 2, top), logo)

    d = ImageDraw.Draw(img)
    # accent rule: one amber element, as in the brand rules
    d.rectangle([(W // 2 - 36, top + logo.height + 22), (W // 2 + 36, top + logo.height + 26)], fill=SUN)

    if tagline:
        rtl = has_arabic(tagline)
        if rtl and not features.check("raqm"):
            sys.exit("Arabic tagline needs Pillow with raqm (libraqm). Build the image where raqm exists or pass an English tagline.")
        font_path = find(APP / "assets/fonts/IBMPlexSansArabic-Medium.ttf")
        font = ImageFont.truetype(str(font_path), 34)
        kw = {"direction": "rtl", "language": "ar"} if rtl else {}
        bbox = d.textbbox((0, 0), tagline, font=font, **kw)
        tw = bbox[2] - bbox[0]
        d.text(((W - tw) // 2 - bbox[0], top + logo.height + 44), tagline, font=font, fill=(255, 255, 255), **kw)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG", optimize=True)
    print(f"wrote {out} ({W}x{H}) logo={logo_path.name} tagline={'yes' if tagline else 'none'}")


if __name__ == "__main__":
    main()
