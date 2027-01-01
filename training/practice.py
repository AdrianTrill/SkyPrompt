"""The small model practices. It draws every wish several times, CLIP looks at the pictures, and the best
drawing becomes a training example, if it can be recognized.

    node training/hints.ts work/practice/questions.jsonl work/wishes/*.txt
    PYTHONPATH=python uv run --group train python training/practice.py work/practice --tries 8

Writes work/practice/best.jsonl. It can be stopped and continued at any time.
"""

import argparse
import json
import subprocess
import time
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from skyprompt.apprentice import TRAINED, Apprentice
from skyprompt.clip import Clip
from skyprompt.settings import ROOT

SIZE = 224
TOGETHER = 40  # wishes at a time
OTHERS = 400  # wishes that the picture could also show
NODE = ["node", "--no-warnings", "--experimental-transform-types"]


class Drawer:
    """training/draw.ts, which stays open because starting it takes a while."""

    def __init__(self, scratch: Path) -> None:
        self._scratch = scratch
        self._process = subprocess.Popen(
            [*NODE, str(ROOT / "training" / "draw.ts")],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
        )

    def draw(self, answers: list[str]) -> tuple[list[dict[str, Any] | None], list[Image.Image]]:
        """What every answer means, or None, and the pictures of those that can fly."""
        assert self._process.stdin and self._process.stdout
        self._process.stdin.write(json.dumps({"answers": answers, "file": str(self._scratch)}) + "\n")
        self._process.stdin.flush()
        drawn: list[dict[str, Any] | None] = json.loads(self._process.stdout.readline())
        pixels = np.fromfile(self._scratch, np.uint8).reshape(-1, SIZE, SIZE, 3)
        return drawn, [Image.fromarray(p) for p in pixels]


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("folder", type=Path)
    options.add_argument("--adapter", type=Path, default=TRAINED)
    options.add_argument("--tries", type=int, default=8, help="the first one is what it finds likeliest")
    options.add_argument("--daring", type=float, default=0.9)
    options.add_argument("--out", default="best.jsonl")
    chosen = options.parse_args()
    asked = [json.loads(line) for line in (chosen.folder / "questions.jsonl").read_text().splitlines()]
    out = chosen.folder / chosen.out
    done = {json.loads(line)["wish"] for line in out.read_text().splitlines()} if out.exists() else set()
    left = [one for one in asked if one["wish"] not in done]
    apprentice, clip = Apprentice(chosen.adapter), Clip()
    drawer = Drawer(chosen.folder / "pictures.raw")
    meanings = clip.texts([one["wish"] for one in asked])
    place = {one["wish"]: i for i, one in enumerate(asked)}
    others = meanings[np.random.default_rng(7).choice(len(asked), min(OTHERS, len(asked)), replace=False)]
    start = time.perf_counter()
    with out.open("a") as file:
        for at in range(0, len(left), TOGETHER):
            some = left[at : at + TOGETHER]
            questions = [one["question"] for one in some]
            answers = apprentice.write(questions)
            if chosen.tries > 1:
                answers += apprentice.write(questions * (chosen.tries - 1), chosen.daring)
            drawn, pictures = drawer.draw(answers)
            looks = clip.pictures(pictures) if pictures else np.zeros((0, 512), np.float32)
            rows = iter(looks)
            tries: list[list[dict[str, Any]]] = [[] for _ in some]
            for i, made in enumerate(drawn):
                if made is None:
                    continue
                look = next(rows)
                own = float(look @ meanings[place[some[i % len(some)]["wish"]]])
                # How sure CLIP is that the picture shows this wish and none of the others.
                rest = np.exp(100 * (others @ look - own)).sum()
                sure = float(1 / (1 + rest))
                first = i < len(some)
                tries[i % len(some)].append({**made, "alike": own, "sure": sure, "first": first})
            for one, drawings in zip(some, tries, strict=True):
                ranked = sorted(drawings, key=lambda t: t["alike"], reverse=True)
                file.write(json.dumps({**one, "tries": ranked}) + "\n")
            file.flush()
            ready = at + len(some)
            minutes = (time.perf_counter() - start) / 60
            print(f"{ready} of {len(left)} wishes in {minutes:.1f} minutes", flush=True)


if __name__ == "__main__":
    main()
