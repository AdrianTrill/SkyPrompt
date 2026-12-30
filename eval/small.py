"""Compares the small trained model, the site and a large language model, after eval/judge.py has judged them.

    python eval/small.py

Writes results/small-model.json and the table between the small-model marks in the README. A prompt without a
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
# Who designs, for which prompts, in which folder, and if the first or the last version counts.
RACES = [
    ("The site: library, combining and closest meaning", "dev", "site", 0),
    ("Small trained model, first try", "dev", "own", 0),
    ("Small trained model, best of 5", "dev", "own", -1),
    ("DeepSeek V4.1 Flash, first try", "dev", "dev", 0),
    ("DeepSeek V4.1 Flash, after a second look", "dev", "dev", -1),
    ("The closest shape among those that it was trained with", "unseen", "closest-unseen", 0),
    ("Small trained model, first try", "unseen", "own-unseen", 0),
    ("Small trained model, best of 5", "unseen", "own-unseen", -1),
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
    return {
        "prompts": len(prompts),
        "designed": sum(row["clear"] > 0 for row in rows),
        "recognized": sum(row["recognized"] for row in rows),
        "clear_match": round(mean(row["clear"] for row in rows), 4),
        "seconds": round(mean(seconds), 1) if seconds else None,
        "each": rows,
    }


def main() -> None:
    results: list[dict[str, Any]] = []
    for designer, prompts, folder, which in RACES:
        if (WORK / folder / "judged.json").exists():
            made = result(choices.load(prompts), WORK / folder, which)
            results.append({"designer": designer, "set": prompts, **made})
    notes = (
        "judge: Qwen3-VL-8B-Instruct, 4 bit. recognized: it picked the right prompt out of 10. clear_match: "
        "how sure it is, on average, that the picture clearly shows the prompt. dev: the 20 development "
        "prompts. unseen: 40 things that were in none of the training data. The small model saw neither set."
    )
    path = ROOT / "results" / "small-model.json"
    path.write_text(json.dumps({"notes": notes, "results": results}, indent=2) + "\n")
    lines = [
        "| Who designs | Prompts | Recognized, 1 of 10 | Clear match | Time per shape |",
        "| --- | --- | ---: | ---: | ---: |",
    ]
    names = {"dev": "20 for development", "unseen": "40 never seen"}
    for r in results:
        time = "at once" if r["seconds"] is None else f"{r['seconds']:.0f} s"
        share = f"{r['recognized']} of {r['prompts']}"
        lines.append(f"| {r['designer']} | {names[r['set']]} | {share} | {r['clear_match']:.0%} | {time} |")
    readme = ROOT / "README.md"
    table = "<!-- small-model -->\n" + "\n".join(lines) + "\n<!-- /small-model -->"
    text = re.sub(r"<!-- small-model -->.*<!-- /small-model -->", table, readme.read_text(), flags=re.DOTALL)
    readme.write_text(text)
    print("\n".join(lines))


if __name__ == "__main__":
    main()
