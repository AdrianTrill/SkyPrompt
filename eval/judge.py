"""An independent judge: Qwen3-VL-8B sees nothing but the drones and picks one of ten prompts.

It didn't design the shapes and isn't told who did. Needs a Mac with an Apple chip:

    uv sync --group judge
    PYTHONPATH=python uv run python eval/judge.py dev work/dev

Judges every version of every shape in a folder of skyprompt.batch, and keeps the answers next to them in
judged.json. Can stop and continue at any time.
"""

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

import choices
from skyprompt.camera import Camera
from skyprompt.eyes import JUDGE, Eyes
from skyprompt.shape import parse_shape


def photograph(folder: Path) -> dict[tuple[str, int], bytes]:
    photos = {}
    with Camera() as camera:
        for path in sorted(folder.glob("[a-z][0-9]*.json")):
            made = json.loads(path.read_text())
            for number, version in enumerate(made["versions"]):
                design = version.get("recipe") or parse_shape(version["shape"])
                photos[made["id"], number] = camera.photo(design, plain=True)
    return photos


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("prompts", choices=["dev", "final", "new", "unseen", "wild"])
    options.add_argument("folders", type=Path, nargs="+")
    options.add_argument(
        "--only", choices=["all", "ends"], default="all", help="ends: first and last version"
    )
    chosen = options.parse_args()
    prompts = choices.load(chosen.prompts)
    # All photos come first, so that Chrome is closed before the vision model needs the memory.
    folders = {folder: photograph(folder) for folder in chosen.folders}
    judge = Eyes(JUDGE)
    for folder, photos in folders.items():
        print(f"{folder}:")
        judge_folder(judge, prompts, folder / "judged.json", photos, chosen.only)


def judge_folder(
    judge: Eyes, prompts: list[dict[str, str]], path: Path, photos: dict[tuple[str, int], bytes], only: str
) -> None:
    text = {p["id"]: p["text"] for p in prompts}
    judged: dict[str, Any] = json.loads(path.read_text()) if path.exists() else {}
    last = dict(photos.keys())  # the last version of every shape
    for (prompt_id, number), png in photos.items():
        name, seen = f"{prompt_id}-{number}", hashlib.sha256(png).hexdigest()[:16]
        if judged.get(name, {}).get("photo") == seen:
            continue
        if only == "ends" and number not in (0, last[prompt_id]):
            continue
        ten = choices.choices(prompts, prompt_id)
        sure = judge.pick(png, [text[i] for i in ten])
        picked = ten[sure.index(max(sure))]
        judged[name] = {
            "photo": seen,
            "picked": picked,
            "right": picked == prompt_id,
            "sure": round(sure[ten.index(prompt_id)], 4),
            "agrees": round(judge.agrees(png, text[prompt_id]), 4),
        }
        path.write_text(json.dumps(judged, indent=1))
        mark = "right" if picked == prompt_id else f"wrong, picked {text[picked]}"
        print(f"{text[prompt_id]} {number}: {mark}, agrees {judged[name]['agrees']:.0%}", flush=True)


if __name__ == "__main__":
    main()
