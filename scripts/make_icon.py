"""Generate the app icon and tray icon with Pillow.

The illustration is intentionally built from simple shapes so it stays legible
at 16px in the Windows tray while matching the little person on the desktop.
"""

from __future__ import annotations

import os
from PIL import Image, ImageDraw, ImageFilter


ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "assets")
os.makedirs(ASSETS, exist_ok=True)

INK = (62, 44, 37, 255)
HAIR = (69, 51, 43, 255)
HAIR_LIGHT = (105, 79, 65, 255)
SKIN = (244, 208, 174, 255)
SKIN_DARK = (223, 177, 141, 255)
BLUSH = (226, 139, 118, 255)
MOSS = (119, 135, 100, 255)
MOSS_DARK = (90, 105, 74, 255)
RUST = (191, 102, 74, 255)
CREAM = (250, 240, 223, 255)
GOLD = (214, 166, 87, 255)


def linear_gradient(size: int, top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    for y in range(size):
        t = y / max(1, size - 1)
        color = tuple(round(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
        draw.line([(0, y), (size, y)], fill=(*color, 255))
    return image


def draw_icon(scale: int = 4) -> Image.Image:
    s = 256 * scale
    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # Warm rounded tile
    tile_mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(tile_mask).rounded_rectangle(
        [10 * scale, 10 * scale, 246 * scale, 246 * scale],
        radius=54 * scale,
        fill=255,
    )
    grad = linear_gradient(s, (248, 227, 190), (232, 199, 148))
    canvas.paste(grad, (0, 0), tile_mask)

    draw = ImageDraw.Draw(canvas)

    def p(value: float) -> int:
        return int(round(value * scale))

    # Soft sun disc
    halo = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    hdraw = ImageDraw.Draw(halo)
    hdraw.ellipse([p(44), p(36), p(218), p(210)], fill=(255, 241, 208, 120))
    halo = halo.filter(ImageFilter.GaussianBlur(radius=12 * scale))
    canvas.alpha_composite(halo)

    # Shoulders / sweater
    body = [
        (p(52), p(246)),
        (p(68), p(197)),
        (p(100), p(172)),
        (p(156), p(172)),
        (p(188), p(197)),
        (p(204), p(246)),
    ]
    draw.polygon(body, fill=MOSS, outline=INK, width=p(3))
    draw.ellipse([p(88), p(202), p(168), p(246)], fill=MOSS_DARK)
    draw.line([(p(70), p(228)), (p(186), p(228))], fill=MOSS_DARK, width=p(2))

    # Scarf
    draw.rounded_rectangle(
        [p(91), p(165), p(165), p(185)],
        radius=p(8),
        fill=RUST,
        outline=INK,
        width=p(2.5),
    )
    draw.polygon(
        [(p(99), p(178)), (p(89), p(211)), (p(109), p(213)), (p(119), p(179))],
        fill=RUST,
        outline=INK,
        width=p(2.5),
    )

    # Hair silhouette and face
    draw.ellipse([p(57), p(47), p(199), p(184)], fill=HAIR, outline=INK, width=p(3.5))
    draw.ellipse([p(69), p(68), p(187), p(184)], fill=SKIN, outline=INK, width=p(3))

    # Side locks
    draw.polygon(
        [(p(62), p(105)), (p(58), p(150)), (p(77), p(177)), (p(85), p(143)), (p(79), p(110))],
        fill=HAIR,
        outline=INK,
        width=p(2),
    )
    draw.polygon(
        [(p(194), p(105)), (p(198), p(150)), (p(179), p(177)), (p(171), p(143)), (p(177), p(110))],
        fill=HAIR,
        outline=INK,
        width=p(2),
    )

    # Fringe with a few soft points
    fringe = [
        (p(68), p(89)),
        (p(72), p(58)),
        (p(104), p(49)),
        (p(128), p(54)),
        (p(155), p(47)),
        (p(188), p(58)),
        (p(190), p(92)),
        (p(176), p(82)),
        (p(163), p(103)),
        (p(149), p(82)),
        (p(135), p(104)),
        (p(121), p(82)),
        (p(105), p(103)),
        (p(92), p(82)),
        (p(81), p(104)),
    ]
    draw.polygon(fringe, fill=HAIR, outline=INK, width=p(2))
    draw.arc([p(78), p(61), p(138), p(113)], 198, 290, fill=HAIR_LIGHT, width=p(2))
    draw.arc([p(132), p(58), p(184), p(106)], 246, 330, fill=HAIR_LIGHT, width=p(2))

    # Ahoge
    draw.line(
        [(p(150), p(51)), (p(157), p(34)), (p(169), p(31)), (p(176), p(39))],
        fill=INK,
        width=p(3),
        joint="curve",
    )

    # Hair clip
    draw.ellipse([p(84), p(83), p(95), p(94)], fill=GOLD, outline=INK, width=p(1.3))

    # Brows
    draw.line(
        [(p(91), p(113)), (p(98), p(108)), (p(107), p(107)), (p(116), p(111))],
        fill=INK,
        width=p(2.2),
        joint="curve",
    )
    draw.line(
        [(p(137), p(111)), (p(146), p(107)), (p(155), p(108)), (p(162), p(113))],
        fill=INK,
        width=p(2.2),
        joint="curve",
    )

    # Eyes
    for left in (91, 137):
        draw.ellipse([p(left), p(119), p(left + 27), p(151)], fill=(255, 249, 237), outline=INK, width=p(2.4))
        draw.ellipse([p(left + 7), p(125), p(left + 21), p(145)], fill=(101, 69, 54))
        draw.ellipse([p(left + 10), p(127), p(left + 16), p(138)], fill=(46, 33, 28))
        draw.ellipse([p(left + 9), p(122), p(left + 13), p(127)], fill=(255, 249, 237))
    draw.line([(p(91), p(117)), (p(118), p(121))], fill=INK, width=p(2.6))
    draw.line([(p(137), p(121)), (p(164), p(117))], fill=INK, width=p(2.6))

    # Blush
    draw.ellipse([p(77), p(142), p(96), p(155)], fill=BLUSH)
    draw.ellipse([p(160), p(142), p(179), p(155)], fill=BLUSH)

    # Nose and mouth
    draw.line([(p(128), p(146)), (p(126), p(152))], fill=SKIN_DARK, width=p(1.5))
    draw.arc([p(120), p(153), p(136), p(165)], 15, 165, fill=(110, 65, 55), width=p(2.2))

    # Tiny buttons on the sweater
    draw.ellipse([p(124), p(207), p(131), p(214)], fill=CREAM, outline=INK, width=p(1))
    draw.ellipse([p(124), p(220), p(131), p(227)], fill=CREAM, outline=INK, width=p(1))

    return canvas.resize((512, 512), Image.LANCZOS)


def draw_tray(scale: int = 4) -> Image.Image:
    s = 64 * scale
    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    def p(value: float) -> int:
        return int(round(value * scale))

    draw.ellipse([p(2), p(2), p(62), p(62)], fill=(246, 225, 190), outline=(107, 82, 58), width=p(1.5))
    # shoulders
    draw.polygon(
        [(p(10), p(60)), (p(16), p(44)), (p(48), p(44)), (p(54), p(60))],
        fill=(112, 127, 92),
        outline=(57, 42, 33),
        width=p(1.4),
    )
    # scarf
    draw.rounded_rectangle([p(24), p(43), p(40), p(48)], radius=p(2), fill=(188, 98, 73))
    # head
    draw.ellipse([p(14), p(10), p(50), p(46)], fill=(70, 51, 43), outline=(57, 42, 33), width=p(1.4))
    draw.ellipse([p(18), p(19), p(46), p(46)], fill=(244, 208, 174))
    # fringe
    draw.polygon(
        [(p(17), p(25)), (p(19), p(13)), (p(32), p(10)), (p(45), p(14)), (p(47), p(26)),
         (p(41), p(22)), (p(36), p(29)), (p(31), p(22)), (p(26), p(29)), (p(22), p(22))],
        fill=(70, 51, 43),
    )
    # eyes
    draw.ellipse([p(23), p(28), p(28), p(34)], fill=(46, 33, 28))
    draw.ellipse([p(36), p(28), p(41), p(34)], fill=(46, 33, 28))
    draw.arc([p(28), p(33), p(36), p(39)], 15, 165, fill=(111, 65, 55), width=p(1.4))
    draw.ellipse([p(19), p(34), p(23), p(37)], fill=(226, 139, 118))
    draw.ellipse([p(41), p(34), p(45), p(37)], fill=(226, 139, 118))

    return canvas.resize((64, 64), Image.LANCZOS)


def main() -> None:
    icon = draw_icon()
    icon_path = os.path.join(ASSETS, "icon.png")
    icon.save(icon_path)
    icon.save(
        os.path.join(ASSETS, "icon.ico"),
        sizes=[(16, 16), (20, 20), (24, 24), (32, 32), (40, 40), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    tray = draw_tray()
    tray.save(os.path.join(ASSETS, "tray.png"))
    print("wrote", icon_path)
    print("wrote", os.path.join(ASSETS, "icon.ico"))
    print("wrote", os.path.join(ASSETS, "tray.png"))


if __name__ == "__main__":
    main()
