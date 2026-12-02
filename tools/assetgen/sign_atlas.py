"""Draw the store's signs and posters into one texture atlas.

Writes assets/textures/signs.png and assets/shared/sign-atlas.ts (the UV region of every sign).
Text uses Noto Sans KR (SIL Open Font License), installed with Windows; pass another OFL font with
--font if it is missing. The output is deterministic: rerun after editing a sign.

    python tools/assetgen/sign_atlas.py
"""
from __future__ import annotations

import argparse
import math
from pathlib import Path
from typing import Callable

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SIZE = 1024
GUTTER = 6

TEAL = "#14a38b"
TEAL_DARK = "#0e7a68"
RED = "#e03131"
YELLOW = "#ffd43b"
BLUE = "#1c7ed6"
INK = "#212529"
PAPER = "#f4f3ee"
WHITE = "#ffffff"

FONT_PATH = Path("C:/Windows/Fonts/NotoSansKR-VF.ttf")


def font(size: int, weight: int = 700) -> ImageFont.FreeTypeFont:
    face = ImageFont.truetype(str(FONT_PATH), size)
    try:
        face.set_variation_by_axes([weight])
    except (OSError, AttributeError):
        pass  # A static font has one weight.
    return face


def text(draw: ImageDraw.ImageDraw, box: tuple[float, float, float, float], value: str, size: int,
         fill: str, weight: int = 700, anchor: str = "mm") -> None:
    """Write `value` centred in `box` (left, top, right, bottom), shrinking it to fit the width."""
    left, top, right, bottom = box
    while size > 6:
        face = font(size, weight)
        if draw.textlength(value, font=face) <= (right - left) * 0.94:
            break
        size -= 1
    x = {"l": left, "m": (left + right) / 2, "r": right}[anchor[0]]
    draw.text((x, (top + bottom) / 2), value, font=face, fill=fill, anchor=anchor)


Painter = Callable[[ImageDraw.ImageDraw, int, int], None]


def store_banner(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=PAPER)
    draw.rectangle((0, 0, h * 1.3, h), fill=TEAL)
    text(draw, (0, 0, h * 1.3, h), "24", int(h * 0.62), WHITE, 900)
    text(draw, (h * 1.45, h * 0.06, w - 24, h * 0.7), "안녕히 가십시오", int(h * 0.5), INK, 800)
    text(draw, (h * 1.45, h * 0.62, w - 24, h * 0.96), "24시 무인 편의점 · 또 오세요", int(h * 0.2), TEAL_DARK, 600)


def cooler(title: str, sub: str) -> Painter:
    def paint(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
        draw.rectangle((0, 0, w, h), fill="#eef6fb")
        draw.rectangle((0, h - 6, w, h), fill=TEAL)
        text(draw, (0, 0, w * 0.62, h - 6), title, int(h * 0.6), TEAL_DARK, 800)
        text(draw, (w * 0.6, 0, w - 10, h - 6), sub, int(h * 0.34), "#4a90b8", 700)
    return paint


def header(value: str) -> Painter:
    def paint(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
        draw.rectangle((0, 0, w, h), fill=TEAL)
        draw.rectangle((6, 6, w - 6, h - 6), outline=WHITE, width=3)
        text(draw, (12, 8, w - 12, h - 8), value, int(h * 0.5), WHITE, 800)
    return paint


def staff_only(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=WHITE)
    draw.rectangle((4, 4, w - 4, h - 4), outline=RED, width=6)
    text(draw, (14, 8, w - 14, h * 0.66), "관계자 외 출입금지", int(h * 0.42), RED, 900)
    text(draw, (14, h * 0.62, w - 14, h - 10), "STAFF ONLY", int(h * 0.22), INK, 700)


def self_checkout(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=TEAL)
    text(draw, (10, 4, w - 10, h * 0.68), "셀프 계산대", int(h * 0.52), WHITE, 800)
    text(draw, (10, h * 0.62, w - 10, h - 6), "SELF CHECKOUT", int(h * 0.22), "#c8f5ec", 700)


def atm(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill="#1864ab")
    text(draw, (8, 0, w * 0.42, h), "ATM", int(h * 0.7), WHITE, 900)
    text(draw, (w * 0.4, 0, w - 8, h), "24시간 이용 가능", int(h * 0.34), "#d0ebff", 700)


def exit_sign(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill="#1b9e4b")
    # A running figure heading for a doorway.
    s = h / 80
    draw.rectangle((w - 70 * s, 12 * s, w - 40 * s, h - 12 * s), outline=WHITE, width=max(2, int(4 * s)))
    cx, cy = 34 * s, 22 * s
    draw.ellipse((cx - 7 * s, cy - 7 * s, cx + 7 * s, cy + 7 * s), fill=WHITE)
    limb = max(3, int(7 * s))
    draw.line((cx - 2 * s, cy + 8 * s, cx - 8 * s, cy + 30 * s), fill=WHITE, width=limb)
    draw.line((cx - 8 * s, cy + 30 * s, cx + 8 * s, cy + 50 * s), fill=WHITE, width=limb)
    draw.line((cx - 8 * s, cy + 30 * s, cx - 22 * s, cy + 46 * s), fill=WHITE, width=limb)
    draw.line((cx - 3 * s, cy + 14 * s, cx + 12 * s, cy + 24 * s), fill=WHITE, width=limb)
    draw.line((cx - 3 * s, cy + 14 * s, cx - 18 * s, cy + 20 * s), fill=WHITE, width=limb)
    text(draw, (60 * s, 0, w - 76 * s, h), "비상구", int(h * 0.5), WHITE, 900)


def door_sticker(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=TEAL)
    draw.rectangle((4, 4, w - 5, h - 5), outline="#c8f5ec", width=2)
    text(draw, (8, 0, w - 8, h), "자동문 · 24시간 영업", int(h * 0.42), WHITE, 800)


def cctv_warning(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=YELLOW)
    for i in range(-h, w, 24):  # Hazard stripes along the top and bottom edges.
        draw.polygon(((i, 0), (i + 12, 0), (i + 12 + 14, 14), (i + 14, 14)), fill=INK)
        draw.polygon(((i, h - 14), (i + 12, h - 14), (i + 12 + 14, h), (i + 14, h)), fill=INK)
    # A camera on its bracket.
    draw.rounded_rectangle((18, 34, 70, 60), radius=6, fill=INK)
    draw.polygon(((70, 40), (84, 34), (84, 60), (70, 54)), fill=INK)
    draw.rectangle((36, 60, 44, 76), fill=INK)
    draw.ellipse((24, 42, 32, 50), fill=RED)
    text(draw, (88, 22, w - 8, h * 0.52), "CCTV", int(h * 0.26), INK, 900)
    text(draw, (88, h * 0.44, w - 8, h * 0.72), "녹화 중", int(h * 0.2), INK, 800)
    text(draw, (10, h * 0.7, w - 10, h - 16), "24시간 촬영하고 있습니다", int(h * 0.12), INK, 700)


def poster(background: str, big: str, big_color: str, line: str, line_color: str, foot: str) -> Painter:
    def paint(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
        draw.rectangle((0, 0, w, h), fill=background)
        # A starburst behind the headline.
        cx, cy, points = w / 2, h * 0.31, []
        for k in range(32):
            radius = w * (0.42 if k % 2 == 0 else 0.33)
            angle = math.pi * 2 * k / 32
            points.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
        draw.polygon(points, fill=WHITE if background != WHITE else YELLOW)
        text(draw, (8, cy - h * 0.14, w - 8, cy + h * 0.14), big, int(h * 0.24), big_color, 900)
        text(draw, (8, h * 0.63, w - 8, h * 0.79), line, int(h * 0.11), line_color, 800)
        draw.rectangle((0, h * 0.84, w, h), fill=INK)
        text(draw, (8, h * 0.84, w - 8, h), foot, int(h * 0.07), WHITE, 700)
    return paint


def robot_poster(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill="#e7f5ff")
    text(draw, (8, 8, w - 8, h * 0.16), "안내 로봇이", int(h * 0.09), INK, 800)
    text(draw, (8, h * 0.13, w - 8, h * 0.27), "도와드립니다!", int(h * 0.09), BLUE, 900)
    # A friendly screen face on a body.
    draw.rounded_rectangle((w * 0.22, h * 0.32, w * 0.78, h * 0.62), radius=14, fill=INK)
    draw.rounded_rectangle((w * 0.28, h * 0.36, w * 0.72, h * 0.58), radius=10, fill="#3bc9db")
    for ex in (0.4, 0.6):
        draw.rounded_rectangle((w * ex - 9, h * 0.42, w * ex + 9, h * 0.5), radius=4, fill=INK)
    draw.arc((w * 0.4, h * 0.46, w * 0.6, h * 0.55), 20, 160, fill=INK, width=4)
    draw.rectangle((w * 0.3, h * 0.62, w * 0.7, h * 0.74), fill="#495057")
    text(draw, (8, h * 0.76, w - 8, h * 0.86), "어서 오세요!", int(h * 0.075), BLUE, 800)
    text(draw, (8, h * 0.86, w - 8, h * 0.96), "밤에도 쉬지 않아요", int(h * 0.06), "#495057", 700)


def wet_floor(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill="#f6c90e")
    top = h * 0.12
    draw.polygon(((w / 2, top), (w * 0.86, h * 0.56), (w * 0.14, h * 0.56)), fill=INK)
    draw.polygon(((w / 2, top + 22), (w * 0.86 - 22, h * 0.56 - 12), (w * 0.14 + 22, h * 0.56 - 12)), fill="#f6c90e")
    text(draw, (w * 0.3, top + 40, w * 0.7, h * 0.52), "!", int(h * 0.26), INK, 900)
    text(draw, (8, h * 0.6, w - 8, h * 0.76), "미끄럼 주의", int(h * 0.12), INK, 900)
    text(draw, (8, h * 0.76, w - 8, h * 0.88), "CAUTION · WET FLOOR", int(h * 0.06), INK, 700)


def rules(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=PAPER)
    text(draw, (8, 6, w - 8, 34), "야간 근무 수칙", 22, INK, 900)
    draw.line((12, 38, w - 12, 38), fill=INK, width=2)
    lines = [
        "1. 모니터는 필요할 때만",
        "2. 딩동 소리 → 조명 확인",
        "3. 로봇이 서 있으면 셔터",
        "4. 인사가 들리면 셔터 올림",
        "5. 전력 0% 절대 금지",
        "6. 로봇의 인사에",
        "   대답하지 말 것",
        "7. 6시 전에 나가지 말 것",
    ]
    face = font(13, 600)
    for index, line in enumerate(lines):
        color = RED if index >= 5 else INK
        draw.text((12, 46 + index * 21), line, font=face, fill=color)


def calendar(draw: ImageDraw.ImageDraw, w: int, h: int) -> None:
    draw.rectangle((0, 0, w, h), fill=PAPER)
    draw.rectangle((0, 0, w, 54), fill=RED)
    text(draw, (6, 2, w - 6, 52), "2026  12월", 30, WHITE, 900)
    cell_w, cell_h, left, top = (w - 16) / 7, 30, 8, 66
    face = font(14, 700)
    for col, day in enumerate("일월화수목금토"):
        draw.text((left + cell_w * (col + 0.5), top), day, font=face, fill=RED if col == 0 else INK, anchor="mm")
    # December 2026 starts on a Tuesday.
    for date in range(1, 32):
        slot = date + 1
        col, row = slot % 7, slot // 7
        x, y = left + cell_w * (col + 0.5), top + 26 + row * cell_h
        draw.text((x, y), str(date), font=face, fill=RED if col == 0 else INK, anchor="mm")
        if date == 1:
            draw.ellipse((x - 13, y - 13, x + 13, y + 13), outline=RED, width=3)


SIGNS: list[tuple[str, int, int, Painter]] = [
    ("store-banner", 960, 120, store_banner),
    ("cooler-a", 448, 56, cooler("시원한 음료", "COLD DRINKS")),
    ("cooler-b", 448, 56, cooler("커피 · 우유 · 주류", "24H")),
    ("header-0", 320, 88, header("과자 · 통조림")),
    ("header-1", 320, 88, header("간식 · 라면")),
    ("header-2", 320, 88, header("과자 · 음료")),
    ("staff-only", 360, 90, staff_only),
    ("self-checkout", 360, 90, self_checkout),
    ("atm", 320, 60, atm),
    ("exit", 240, 75, exit_sign),
    ("door", 260, 56, door_sticker),
    ("cctv", 180, 120, cctv_warning),
    ("poster-1p1", 160, 224, poster(RED, "1+1", RED, "행사 상품", WHITE, "이번 주 한정")),
    ("poster-2p1", 160, 224, poster(BLUE, "2+1", BLUE, "골라 담기", WHITE, "음료 · 과자")),
    ("poster-sale", 160, 224, poster(YELLOW, "50%", RED, "최대 할인", INK, "라면 · 즉석식품")),
    ("poster-new", 160, 224, poster(TEAL, "NEW", TEAL, "신상품 입고", WHITE, "매주 새로운 맛")),
    ("poster-robot", 160, 224, robot_poster),
    ("wet-floor", 168, 224, wet_floor),
    ("rules", 168, 224, rules),
    ("calendar", 168, 224, calendar),
]


def pack(signs: list[tuple[str, int, int, Painter]]) -> dict[str, tuple[int, int, int, int]]:
    """First-fit shelves, tallest signs first; each sign keeps a gutter for mipmapping."""
    placed: dict[str, tuple[int, int, int, int]] = {}
    shelves: list[list[int]] = []  # [top, height, used width]
    for name, w, h, _ in sorted(signs, key=lambda sign: (-sign[2], -sign[1], sign[0])):
        cell_w, cell_h = w + GUTTER * 2, h + GUTTER * 2
        shelf = next((s for s in shelves if s[1] >= cell_h and s[2] + cell_w <= SIZE), None)
        if shelf is None:
            top = shelves[-1][0] + shelves[-1][1] if shelves else 0
            shelf = [top, cell_h, 0]
            shelves.append(shelf)
        placed[name] = (shelf[2] + GUTTER, shelf[0] + GUTTER, w, h)
        shelf[2] += cell_w
    bottom = shelves[-1][0] + shelves[-1][1]
    if bottom > SIZE:
        raise SystemExit(f"signs overflow the {SIZE}px atlas ({bottom}px)")
    return placed


def main() -> None:
    global FONT_PATH
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--font", type=Path, default=FONT_PATH)
    args = parser.parse_args()
    FONT_PATH = args.font

    atlas = Image.new("RGBA", (SIZE, SIZE), (128, 128, 128, 255))
    layout = pack(SIGNS)
    for name, w, h, paint in SIGNS:
        x, y, _, _ = layout[name]
        tile = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        paint(ImageDraw.Draw(tile), w, h)
        # Bleed the edge pixels into the gutter so mip levels do not pick up neighbours.
        padded = tile.resize((w + GUTTER * 2, h + GUTTER * 2), Image.Resampling.NEAREST)
        atlas.paste(padded, (x - GUTTER, y - GUTTER))
        atlas.paste(tile, (x, y))

    textures = ROOT / "assets" / "textures"
    textures.mkdir(parents=True, exist_ok=True)
    atlas.convert("RGB").save(textures / "signs.png", optimize=True)

    lines = [
        "// Generated by tools/assetgen/sign_atlas.py from its drawing code; rerun it instead of editing.",
        "",
        "/** Signs and posters in assets/textures/signs.png: [u0, v0, u1, v1] with v0 at the top edge. */",
        "export const SIGN_ATLAS = {",
    ]
    for name, w, h, _ in SIGNS:
        x, y, _, _ = layout[name]
        rect = [x / SIZE, y / SIZE, (x + w) / SIZE, (y + h) / SIZE]
        lines.append(f"  '{name}': [{', '.join(f'{value:.6f}'.rstrip('0').rstrip('.') for value in rect)}],")
    lines += [
        "} as const satisfies Record<string, readonly [number, number, number, number]>;",
        "",
        "export type SignName = keyof typeof SIGN_ATLAS;",
        "",
        "/** Width over height of each sign as drawn, so it is placed undistorted. */",
        "export const signAspect = (name: SignName) => {",
        "  const [u0, v0, u1, v1] = SIGN_ATLAS[name];",
        "  return (u1 - u0) / (v1 - v0);",
        "};",
        "",
    ]
    (ROOT / "assets" / "shared" / "sign-atlas.ts").write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(f"wrote {textures / 'signs.png'} and assets/shared/sign-atlas.ts ({len(SIGNS)} signs)")


if __name__ == "__main__":
    main()
