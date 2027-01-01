"""The result of the final test, after eval/judge.py has judged it.

    PYTHONPATH=python uv run python eval/final.py

Writes results/final.json and the table between the final-test marks in the README. A wish without a shape
counts as not recognized.
"""

import json
import re
from pathlib import Path
from statistics import mean, median
from typing import Any

import choices
from skyprompt.settings import ROOT

WORK = ROOT / "work"
# What is shown, in which folder, and if the first or the last version counts.
RACES = [
    ("The AI, after its second look", "page", -1),
    ("The AI, its first idea", "page", 0),
    ("Without the AI: the closest shape in the library", "site", 0),
    ("The same model without training, with the language explained", "untrained", 0),
]
NOTES = (
    "judge: Qwen3-VL-8B-Instruct, 4 bit, sees only the drones. recognized: it picked the right prompt out "
    "of 10, so guessing gives 10%. clear_match: how sure it is, on average, that the picture clearly shows "
    "the prompt. Everything near the 100 prompts was kept out of the library and out of the training. The AI "
    "was measured on the real page in Chrome on an Apple M4 that also had other work to do. seconds: from "
    "Enter to the first movement."
)


def result(prompts: list[dict[str, str]], folder: Path, which: int) -> dict[str, Any]:
    path = folder / "judged.json"
    judged = json.loads(path.read_text()) if path.exists() else {}
    rows: list[dict[str, Any]] = []
    seconds = []
    for prompt in prompts:
        versions = json.loads((folder / f"{prompt['id']}.json").read_text())["versions"]
        row = {"prompt": prompt["text"], "kind": prompt["kind"], "drawn": bool(versions)}
        row |= {"recognized": False, "clear": 0.0}
        if versions:
            answer = judged[f"{prompt['id']}-{which % len(versions)}"]
            row |= {"recognized": answer["right"], "clear": answer["agrees"]}
            seconds += [versions[0]["seconds"]] if "seconds" in versions[0] else []
        rows.append(row)
    kinds = {kind: [row for row in rows if row["kind"] == kind] for kind in ("plain", "odd")}
    return {
        "drawn": sum(row["drawn"] for row in rows),
        "recognized": sum(row["recognized"] for row in rows),
        "of": len(rows),
        **{kind: f"{sum(row['recognized'] for row in some)} of {len(some)}" for kind, some in kinds.items()},
        "clear_match": round(mean(row["clear"] for row in rows), 4),
        "seconds": round(median(seconds), 1) if seconds and folder.name.endswith("page") else None,
        "each": rows,
    }


def main() -> None:
    prompts = choices.load("final")
    results = [
        {"designer": name, **result(prompts, WORK / f"final-{folder}", which)}
        for name, folder, which in RACES
    ]
    path = ROOT / "results" / "final.json"
    path.write_text(json.dumps({"notes": NOTES, "results": results}, indent=2) + "\n")
    lines = [
        "| What the drones show | Recognized | Single things | Odd combinations | Clear match |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for r in results:
        share = f"{r['recognized']} of {r['of']}"
        lines.append(f"| {r['designer']} | {share} | {r['plain']} | {r['odd']} | {r['clear_match']:.0%} |")
    readme = ROOT / "README.md"
    table = "<!-- final-test -->\n" + "\n".join(lines) + "\n<!-- /final-test -->"
    old = r"<!-- final-test -->.*<!-- /final-test -->"
    readme.write_text(re.sub(old, table, readme.read_text(), flags=re.DOTALL))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
