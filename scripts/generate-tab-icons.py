#!/usr/bin/env python3
"""Render tab bar icons from the bundled Material Symbols font.

Native tab icons need image sources on Android. expo-router's `md` prop renders them at
runtime with expo-symbols' own font copy, which is the lazy font load that showed empty
boxes on some devices, so we ship pre-rendered PNGs instead (white glyphs, tinted by the tab
bar via renderingMode="template").

Usage: python3 scripts/generate-tab-icons.py   (requires Pillow)
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "assets/fonts/MaterialSymbols_400Regular.ttf"
OUT = ROOT / "assets/images/tabIcons"

# file name -> Material Symbols codepoint (see https://fonts.google.com/icons)
ICONS = {
    "home": 0xE88A,  # home
    "scan": 0xF206,  # qr_code_scanner
    "checkout": 0xE9BA,  # logout
    "notes": 0xE029,  # mic
    "verify": 0xE8E8,  # verified_user
}

BASE = 24  # dp
SUPERSAMPLE = 8


def render(codepoint: int, size: int) -> Image.Image:
    big = size * SUPERSAMPLE
    font = ImageFont.truetype(str(FONT), big)
    canvas = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    # Material Symbols glyphs fill a 1em square that sits on the baseline.
    ImageDraw.Draw(canvas).text((0, big), chr(codepoint), font=font, fill=(255, 255, 255, 255), anchor="ls")
    return canvas.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, codepoint in ICONS.items():
        for scale in (1, 2, 3):
            suffix = "" if scale == 1 else f"@{scale}x"
            render(codepoint, BASE * scale).save(OUT / f"{name}{suffix}.png")
    print(f"Wrote {len(ICONS) * 3} icons to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
