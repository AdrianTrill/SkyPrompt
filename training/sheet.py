"""Draws the drones of many shapes on contact sheets, much faster than the real page.

uv run python training/sheet.py work/data/food.json
"""

import json
import sys
from pathlib import Path

import numpy as np
from numpy.typing import NDArray
from PIL import Image, ImageDraw, ImageFont

COLUMNS, ROWS, CELL = 6, 5, 230


def picture(drones: NDArray[np.float32], size: int) -> Image.Image:
    """Every drone is a soft spot of light. One row has x, y, z, the color, and the brightness."""
    x, y = drones[:, 0], drones[:, 1]
    span = max(float(np.ptp(x)), float(np.ptp(y)), 1.0) * 1.06
    scale = 2 * size  # twice as large, for smooth edges
    px = (x - (x.min() + x.max()) / 2) / span * scale + scale / 2
    py = scale / 2 - (y - (y.min() + y.max()) / 2) / span * scale
    light = np.clip(drones[:, 3:6], 0, 1) ** 2.2 * drones[:, 6:7]
    spread = max(0.9, 0.8 / span * scale)
    reach = int(np.ceil(2.2 * spread))
    sky = np.zeros((scale + 8, scale + 8, 3), np.float32)
    column, row = np.floor(px).astype(int), np.floor(py).astype(int)
    for dy in range(-reach, reach + 1):
        for dx in range(-reach, reach + 1):
            far = (column + dx + 0.5 - px) ** 2 + (row + dy + 0.5 - py) ** 2
            glow = np.exp(-far / (2 * spread**2))[:, None]
            at = np.clip(row + dy + 4, 0, scale + 7), np.clip(column + dx + 4, 0, scale + 7)
            np.add.at(sky, at, light * glow)
    small = sky[4:-4, 4:-4].reshape(size, 2, size, 2, 3).mean((1, 3))
    shown = (1 - np.exp(-2.6 * small)) ** (1 / 2.2)
    return Image.fromarray((shown * 255).astype(np.uint8))


def main() -> None:
    source = Path(sys.argv[1])
    entries = json.loads(source.read_text())
    font = ImageFont.load_default(13)
    for page in range(0, len(entries), COLUMNS * ROWS):
        part = entries[page : page + COLUMNS * ROWS]
        rows = -(-len(part) // COLUMNS)
        sheet = Image.new("RGB", (COLUMNS * CELL, rows * (CELL + 18)), (6, 9, 18))
        pen = ImageDraw.Draw(sheet)
        for i, entry in enumerate(part):
            left, top = i % COLUMNS * CELL, i // COLUMNS * (CELL + 18)
            drones = np.fromfile(source.with_name(entry["file"]), np.float32).reshape(-1, 7)
            sheet.paste(picture(drones, CELL - 8), (left + 4, top + 4))
            pen.text((left + 5, top + CELL - 1), entry["name"][:36], (170, 190, 230), font)
        path = source.with_name(f"{source.stem}-{page // (COLUMNS * ROWS) + 1}.jpg")
        sheet.save(path, quality=88)
        print(path)


if __name__ == "__main__":
    main()
