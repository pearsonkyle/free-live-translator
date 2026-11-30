"""Generate the PWA icon set into public/icons (run: python3 scripts/make_icons.py)."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BG = (15, 23, 42)
ACCENT = (56, 189, 248)
OUT = Path(__file__).resolve().parent.parent / "public" / "icons"


def find_font(size: int) -> ImageFont.ImageFont:
    for name in ("DejaVuSans-Bold.ttf", "Arial Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def draw_icon(size: int, safe_fraction: float) -> Image.Image:
    img = Image.new("RGB", (size, size), BG)
    draw = ImageDraw.Draw(img)
    inner = size * safe_fraction
    pad = (size - inner) / 2
    draw.rounded_rectangle(
        (pad, pad, size - pad, size - pad), radius=inner * 0.22, outline=ACCENT, width=max(2, size // 40)
    )
    font = find_font(int(inner * 0.42))
    draw.text((size / 2, size / 2), "A", font=font, fill=ACCENT, anchor="mm")
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    draw_icon(192, 0.8).save(OUT / "icon-192.png")
    draw_icon(512, 0.8).save(OUT / "icon-512.png")
    draw_icon(512, 0.6).save(OUT / "maskable-512.png")
    draw_icon(180, 0.8).save(OUT / "apple-touch-icon.png")


if __name__ == "__main__":
    main()
