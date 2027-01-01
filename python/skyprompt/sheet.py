"""Puts photos of designed shapes side by side, first version and last.

PYTHONPATH=python uv run python -m skyprompt.sheet work/dev before-after.jpg --only d04 d06
"""

import argparse
import base64
import html
import json
from pathlib import Path

from skyprompt.camera import Camera
from skyprompt.shape import parse_shape

STYLE = """
body { margin: 0; padding: 24px; width: max-content }
body { background: #05070d; color: #dfe8ff; font: 19px system-ui }
main { display: grid; gap: 22px 26px }
figure { margin: 0; display: grid; gap: 4px }
figcaption { grid-column: 1 / -1; padding: 2px 4px 5px; font-weight: 600 }
img { width: 300px; height: 300px; border-radius: 8px }
span { padding: 0 4px; font-size: 14px; color: #8fa3cf }
"""


def figure(prompt: str, photos: list[tuple[str, bytes]]) -> str:
    cells = ""
    for label, png in photos:
        data = base64.b64encode(png).decode()
        cells += f'<div><img src="data:image/png;base64,{data}"><br><span>{html.escape(label)}</span></div>'
    columns = f'style="grid-template-columns: repeat({len(photos)}, auto)"'
    return f"<figure {columns}><figcaption>{html.escape(prompt)}</figcaption>{cells}</figure>"


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("folder", type=Path, help="made by skyprompt.batch")
    options.add_argument("picture", type=Path, help="a .jpg or .png file")
    options.add_argument("--columns", type=int, default=3)
    options.add_argument("--labels", nargs=2, default=["first try", "after the fix"])
    options.add_argument("--only", nargs="*", help="ids of prompts")
    chosen = options.parse_args()
    figures = []
    with Camera((600, 600)) as camera:
        for path in sorted(chosen.folder.glob("[a-z][0-9]*.json")):
            made = json.loads(path.read_text())
            if (chosen.only and made["id"] not in chosen.only) or not made["versions"]:
                continue
            ends = [made["versions"][0], made["versions"][-1]][: len(made["versions"])]
            photos = [camera.photo(parse_shape(v["shape"]), plain=True) for v in ends]
            figures.append(figure(made["prompt"], list(zip(chosen.labels, photos, strict=False))))
        grid = (
            f'<main style="grid-template-columns: repeat({chosen.columns}, auto)">{"".join(figures)}</main>'
        )
        chosen.picture.write_bytes(camera.print_page(f"<style>{STYLE}</style>{grid}", chosen.picture.suffix))


if __name__ == "__main__":
    main()
