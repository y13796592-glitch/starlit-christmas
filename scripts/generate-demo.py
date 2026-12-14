"""Regenerate the twelve fictional demo illustrations with Pillow."""
from pathlib import Path
import math
import random

from PIL import Image, ImageDraw, ImageFilter


SIZE = 480, 560
PALETTES = [
    ((24, 20, 53), (93, 74, 126), (246, 184, 161)),
    ((14, 25, 54), (47, 91, 106), (148, 226, 193)),
    ((30, 19, 54), (99, 54, 108), (247, 162, 182)),
    ((17, 25, 58), (60, 72, 134), (171, 202, 255)),
    ((37, 19, 43), (120, 66, 97), (255, 197, 142)),
    ((25, 16, 55), (83, 58, 135), (210, 168, 255)),
]


def mix(a, b, amount):
    return tuple(round(x + (y - x) * amount) for x, y in zip(a, b))


def ellipse(draw, x, y, radius, fill):
    draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=fill)


def illustration(index):
    rng = random.Random(900 + index * 219)
    width, height = SIZE
    top, horizon, light = PALETTES[index % len(PALETTES)]
    image = Image.new("RGB", SIZE, top)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        draw.line((0, y, width, y), fill=mix(top, horizon, (y / height) ** 1.4))

    x, y = rng.randint(100, 365), rng.randint(124, 247)
    glow = Image.new("RGB", SIZE)
    glow_draw = ImageDraw.Draw(glow)
    ellipse(glow_draw, x, y, 72, mix(top, light, .42))
    for band in range(3):
        points = [(u, 155 + 27 * band + 68 * math.sin(u / 170 + index * .8 + band * .26))
                  for u in range(-100, width + 105, 7)]
        glow_draw.line(points, fill=mix(top, light, .35 - band * .08), width=14)
    image = Image.blend(image, glow.filter(ImageFilter.GaussianBlur(36)), .31)
    draw = ImageDraw.Draw(image)
    for _ in range(137):
        sx, sy = rng.uniform(0, width), rng.uniform(0, height * .76)
        radius = rng.choices([.45, .85, 1.4, 2.1], [48, 29, 15, 3])[0]
        shade = mix(top, light, .34 + rng.random() * .59)
        ellipse(draw, sx, sy, radius, shade)
        if radius > 2:
            draw.line((sx, sy - 5, sx, sy + 5), fill=shade)
            draw.line((sx - 4, sy, sx + 4, sy), fill=shade)
    ellipse(draw, x, y, 14 + index % 6 * 4, mix(light, (255, 240, 220), .52))

    def ridge(level, count, base, snowy):
        points = [(x, level + rng.randint(-45, 39)) for x in range(-60, width + 90, width // count)]
        draw.polygon([*points, (width + 90, height), (-60, height)], fill=base)
        if snowy:
            for i in range(1, len(points) - 1):
                px, py = points[i]
                if py < points[i - 1][1] and py < points[i + 1][1]:
                    draw.polygon([(px, py), mix(points[i - 1], (px, py), .58),
                                  (px + 6, py + 19), mix(points[i + 1], (px, py), .68)],
                                 fill=mix(base, light, .45))

    ridge(374, 7, mix(top, horizon, .68), True)
    ridge(424, 8, mix(top, horizon, .42), True)
    ridge(487, 6, mix(top, (6, 10, 25), .52), False)
    for i in range(24):
        px, py = rng.randrange(-10, width + 10), rng.randrange(487, height + 30)
        tree = rng.randint(30, 112)
        shade = mix(top, (5, 9, 20), .44 + i / 42)
        for branch in range(4):
            b = py - tree + tree * branch * .17
            half = tree * (.11 + branch * .045)
            draw.polygon([(px, b), (px - half, b + tree * .48), (px + half, b + tree * .48)], fill=shade)
        draw.rectangle((px - 2, py - 23, px + 2, py + 5), fill=shade)
    return image


if __name__ == "__main__":
    directory = Path(__file__).resolve().parents[1] / "public" / "assets" / "demo"
    directory.mkdir(parents=True, exist_ok=True)
    for index in range(12):
        illustration(index).save(directory / f"{index + 1:02}.webp", quality=85, method=6)
