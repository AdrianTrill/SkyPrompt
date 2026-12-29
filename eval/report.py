"""Sums up what the judge said about a folder of designs: python eval/report.py dev work/dev

Also plans every flight between the shapes and checks it for near-crashes. Writes results/designer-dev.json
and the part between the designer marks in the README. Prompts without a shape count as not recognized.
"""

import argparse
import json
import re
from pathlib import Path
from statistics import mean
from typing import Any

import choices
import numpy as np
from skyprompt.core import assign, check_flight, form
from skyprompt.settings import ROOT, Settings, load_settings
from skyprompt.shape import parse_shape


def summary(rows: list[dict[str, Any]], settings: Settings) -> dict[str, Any]:
    made = [row for row in rows if row["made"]]
    tokens = [(row["cost"]["input_tokens"], row["cost"]["output_tokens"]) for row in made]
    return {
        "recognized": sum(row["right"] for row in rows),
        "clear_match": round(mean(row["agrees"] for row in rows), 4),
        "valid": len(made),
        "seconds": round(mean(row["cost"]["seconds"] for row in made), 1),
        "input_tokens": round(mean(before for before, _ in tokens)),
        "output_tokens": round(mean(after for _, after in tokens)),
        "dollars": round(mean(settings.cost(*pair) for pair in tokens), 6),
    }


def rows(prompts: list[dict[str, str]], folder: Path, last: bool) -> list[dict[str, Any]]:
    judged = json.loads((folder / "judged.json").read_text())
    table = []
    for prompt in prompts:
        path = folder / f"{prompt['id']}.json"
        made = json.loads(path.read_text()) if path.exists() else {"versions": []}
        versions = made["versions"]
        row: dict[str, Any] = {
            "prompt": prompt["text"],
            "made": bool(versions),
            "right": False,
            "agrees": 0.0,
        }
        if versions:
            number = len(versions) - 1 if last else 0
            cost = made["cost"] if last else versions[0]["cost"]  # the last one paid for every look
            row |= judged[f"{prompt['id']}-{number}"] | {"cost": cost}
        table.append(row)
    return table


def flights(folder: Path) -> dict[str, float]:
    """Every flight from one of the shapes to another, at the exact moment when each pair is closest."""
    made = [json.loads(path.read_text())["versions"] for path in sorted(folder.glob("[a-z][0-9]*.json"))]
    formations = [formed for v in made if v and (formed := form(parse_shape(v[-1]["shape"])))]
    flown = []
    for start in formations:
        for end in formations:
            if start is not end:
                goal_of, _, _ = assign(start.beginning, end.beginning)
                flown.append(check_flight(start.beginning, np.ascontiguousarray(end.beginning[goal_of])))
    return {
        "flights": len(flown),
        "near_crashes": sum(pairs for _, pairs in flown),
        "closest_m": round(min(closest for closest, _ in flown), 2),
        "closest_while_moving_m": round(min(formation.closest for formation in formations), 2),
    }


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("prompts", choices=["dev", "final"])
    options.add_argument("folder", type=Path)
    chosen = options.parse_args()
    prompts, settings = choices.load(chosen.prompts), load_settings()
    ends = {"first": rows(prompts, chosen.folder, False), "fixed": rows(prompts, chosen.folder, True)}
    result: dict[str, Any] = {
        "designer": settings.model,
        "judge": "Qwen3-VL-8B-Instruct, 4 bit",
        "prompts": len(prompts),
        "notes": "recognized: the judge picked the right prompt out of 10. clear_match: how sure it is, on "
        "average, that the picture clearly shows the prompt. dollars: at the public price per shape.",
        **{name: summary(table, settings) for name, table in ends.items()},
        "flights": flights(chosen.folder),
        "each": [
            {"prompt": a["prompt"], "first": [a["right"], a["agrees"]], "fixed": [b["right"], b["agrees"]]}
            for a, b in zip(ends["first"], ends["fixed"], strict=True)
        ],
    }
    (ROOT / "results" / f"designer-{chosen.prompts}.json").write_text(json.dumps(result, indent=2) + "\n")
    lines = [
        f"| {len(prompts)} prompts | Recognized, 1 of 10 | Clear match | Time per shape | Public price |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for label, name in (("First try", "first"), ("After the second look", "fixed")):
        s = result[name]
        price = f"${s['dollars']:.4f}"
        lines.append(
            f"| {label} | {s['recognized']} | {s['clear_match']:.0%} | {s['seconds']:.0f} s | {price} |"
        )
    f = result["flights"]
    lines += [
        "",
        f"All {f['flights']} flights from one of these shapes to another, checked over the whole way: "
        f"{f['near_crashes']} near-crashes.",
        f"The closest that two drones ever got was {f['closest_m']} m in flight and "
        f"{f['closest_while_moving_m']} m while a shape moves.",
    ]
    readme = ROOT / "README.md"
    table = "<!-- designer -->\n" + "\n".join(lines) + "\n<!-- /designer -->"
    text = re.sub(r"<!-- designer -->.*<!-- /designer -->", table, readme.read_text(), flags=re.DOTALL)
    readme.write_text(text)
    print("\n".join(lines))


if __name__ == "__main__":
    main()
