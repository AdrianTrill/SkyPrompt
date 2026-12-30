"""Chooses what the small model learns from its own practice: for every wish the drawing that CLIP recognizes
best, if it recognizes it well enough.

    python training/choose.py work/practice/best.jsonl

Writes work/training/practice.jsonl, which make_data.ts adds to the other examples.
"""

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).parent.parent
ALIKE = 0.265  # how well the picture has to fit the wish. Handwritten examples get 0.263 on average
SURE = 0.12  # and how sure CLIP has to be that it is this wish and none of 400 others
CLEAR = 0.6  # surer than this is enough by itself


def cheats(wish: str, recipe: str) -> bool:
    """CLIP can read. The word "lion" isn't a picture of a lion, unless somebody wished for words."""
    words = set(re.findall(r"[a-z0-9]+", wish.lower()))
    written = [w.lower() for text in re.findall(r"\btext ([A-Z0-9!?&' .:+-]+)", recipe) for w in text.split()]
    return any(word in words for word in written if len(word) > 2)


def good(wish: str, tries: list[dict[str, Any]]) -> dict[str, Any] | None:
    # If the likeliest answer writes words too, they probably belong there: "happy new year".
    first = next((one for one in tries if one["first"]), None)
    words_wanted = first is not None and " text " in f" {first['recipe']}"
    for one in tries:  # the best one comes first
        clear = one["sure"] >= CLEAR or (one["alike"] >= ALIKE and one["sure"] >= SURE)
        if clear and (words_wanted or not cheats(wish, one["recipe"])):
            return one
    return None


def main() -> None:
    rows = [json.loads(line) for file in sys.argv[1:] for line in Path(file).read_text().splitlines()]
    chosen = [(row["wish"], best) for row in rows if (best := good(row["wish"], row["tries"]))]
    out = ROOT / "work" / "training" / "practice.jsonl"
    lines = [
        json.dumps({"wish": wish, "idea": one["idea"], "recipe": one["recipe"]}) + "\n"
        for wish, one in chosen
    ]
    out.write_text("".join(lines))
    print(f"{len(chosen)} of {len(rows)} wishes have a drawing that is good enough")


if __name__ == "__main__":
    main()
