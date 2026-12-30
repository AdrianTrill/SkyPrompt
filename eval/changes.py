"""How well the small model changes what is in the sky: "he looks too happy, make him grumpy".

    cd web
    node --no-warnings --experimental-transform-types library/ask-changes.ts > ../work/changes.jsonl
    cd ..
    PYTHONPATH=python uv run --group judge python eval/changes.py work/training/adapter

A change is right if the new recipe has what was asked for, no longer has what had to go, and still has
everything else that eval/prompts/changes.json names.
"""

import argparse
import json
import re
from pathlib import Path

from skyprompt.apprentice import TRAINED, Apprentice
from skyprompt.settings import ROOT


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("adapter", type=Path, nargs="?", default=TRAINED)
    adapter = options.parse_args().adapter
    changes = json.loads((ROOT / "eval" / "prompts" / "changes.json").read_text())["changes"]
    asked = [json.loads(line) for line in (ROOT / "work" / "changes.jsonl").read_text().splitlines()]
    answers = Apprentice(adapter).write([one["question"] for one in asked])
    right = 0
    for change, question, answer in zip(changes, asked, answers, strict=True):
        idea, _, recipe = answer.partition("\n")

        def says(pattern: str, recipe: str = recipe) -> bool:
            return re.search(pattern, recipe, re.MULTILINE) is not None

        missing = [p for p in change.get("has", []) + change["keeps"] if not says(p)]
        missing += [f"without {p}" for p in change.get("not", []) if says(p)]
        right += not missing
        noticed = "" if question["noticed"] else " (the page would not notice this)"
        result = "WRONG" if missing else "right"
        print(f"{result}: {change['title']}, {change['wish']}{noticed}\n    > {idea}")
        if missing:
            print("    " + recipe.replace("\n", "\n    ") + f"\n    missing: {', '.join(missing)}")
    by_itself = sum(question["noticed"] for question in asked)
    print(f"{right} of {len(changes)} are right. The page notices {by_itself} of them by itself.")


if __name__ == "__main__":
    main()
