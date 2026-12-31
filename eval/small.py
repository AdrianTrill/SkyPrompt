"""Compares what visitors get with and without the small model, after eval/judge.py has judged it.

    python eval/small.py

Writes results/small-model.json and the table between the small-model marks in the README. A wish without a
shape counts as not recognized.
"""

import json
import re
from pathlib import Path
from statistics import mean
from typing import Any

import choices
from skyprompt.settings import ROOT

WORK = ROOT / "work"
SETS = {"final": "100 prompts of the final test", "wild": "40 open wishes", "new": "34 unknown things"}
# What is shown, in which folder, and if the first or the last version counts.
RACES = [
    ("Without the AI: known, put together, or the closest shape", "site", 0),
    ("The AI, its first idea", "page", 0),
    ("The AI, after its second look", "page", -1),
    ("The same model without training, with the language explained", "untrained", 0),
]


def result(prompts: list[dict[str, str]], folder: Path, which: int) -> dict[str, Any]:
    judged = json.loads((folder / "judged.json").read_text())
    rows, seconds = [], []
    for prompt in prompts:
        path = folder / f"{prompt['id']}.json"
        versions = json.loads(path.read_text())["versions"] if path.exists() else []
        row: dict[str, Any] = {"prompt": prompt["text"], "recognized": False, "clear": 0.0}
        if versions:
            number = which % len(versions)
            answer = judged[f"{prompt['id']}-{number}"]
            row |= {"recognized": answer["right"], "clear": answer["agrees"]}
            took = versions[number].get("seconds") or versions[number].get("cost", {}).get("seconds")
            if took:
                seconds.append(took)
        rows.append(row)
    kinds: dict[str, str] = {}
    for kind in sorted({prompt["kind"] for prompt in prompts}):
        some = [
            row["recognized"] for row, prompt in zip(rows, prompts, strict=True) if prompt["kind"] == kind
        ]
        kinds[kind] = f"{sum(some)} of {len(some)}"
    return {
        "prompts": len(prompts),
        "designed": sum(row["clear"] > 0 for row in rows),
        "recognized": sum(row["recognized"] for row in rows),
        "recognized_by_kind": kinds,
        "clear_match": round(mean(row["clear"] for row in rows), 4),
        "seconds": round(mean(seconds), 1) if seconds else None,
        "each": rows,
    }


def main() -> None:
    results: list[dict[str, Any]] = []
    for prompts in SETS:
        for designer, folder, which in RACES:
            path = WORK / f"{prompts}-{folder}"
            if (path / "judged.json").exists():
                results.append(
                    {"designer": designer, "set": prompts, **result(choices.load(prompts), path, which)}
                )
    notes = (
        "judge: Qwen3-VL-8B-Instruct, 4 bit. recognized: it picked the right prompt out of 10. clear_match: "
        "how sure it is, on average, that the picture clearly shows the prompt. wild: 40 open wishes, "
        "written before the training examples and kept out of them. new: 34 things, picked by chance and "
        "taken out of the training data and, for this test, out of the library. The last two rows were "
        "measured on the real page, with the model in the browser. seconds: from Enter to the first movement."
    )
    path = ROOT / "results" / "small-model.json"
    path.write_text(json.dumps({"notes": notes, "results": results}, indent=2) + "\n")
    lines = [
        "| What the drones show | For | Recognized, 1 of 10 | Clear match | Time |",
        "| --- | --- | ---: | ---: | ---: |",
    ]
    for r in results:
        time = "at once" if r["seconds"] is None else f"{r['seconds']:.0f} s"
        share = f"{r['recognized']} of {r['prompts']}"
        lines.append(f"| {r['designer']} | {SETS[r['set']]} | {share} | {r['clear_match']:.0%} | {time} |")
    readme = ROOT / "README.md"
    table = "<!-- small-model -->\n" + "\n".join(lines) + "\n<!-- /small-model -->"
    text = re.sub(r"<!-- small-model -->.*<!-- /small-model -->", table, readme.read_text(), flags=re.DOTALL)
    readme.write_text(text)
    print("\n".join(lines))


if __name__ == "__main__":
    main()
