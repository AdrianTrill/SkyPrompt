"""Lets the model design a list of prompts, one after the other. Can stop and continue at any time.

    PYTHONPATH=python uv run python -m skyprompt.batch eval/prompts/dev.json work/dev

Every prompt gets a file with all versions of its shape, and what they cost. Prompts that already have
one are skipped. The model's server may be shared, so there is never more than one request at a time.
"""

import argparse
import json
import time
from collections.abc import Callable
from dataclasses import asdict
from functools import partial
from pathlib import Path
from typing import Any

from skyprompt.camera import Camera
from skyprompt.designer import DesignError, RefusedError, Usage
from skyprompt.model import Model, ModelError
from skyprompt.reviewer import versions
from skyprompt.settings import load_settings

PAUSES = (20, 60, 300)  # seconds


def make(
    model: Model, prompt: str, camera: Camera | None, rounds: int | None, **options: Any
) -> dict[str, Any]:
    result: dict[str, Any] = {"prompt": prompt, "model": model.settings.model, **options, "result": "made"}
    made = result["versions"] = []
    usage = Usage()
    try:
        for version in versions(model, prompt, camera, rounds, usage, **options):
            made.append({**asdict(version), "shape": version.shape.to_json()})
    except RefusedError as error:
        result["result"] = f"refused as {error.reason}"
    except DesignError as error:
        result["result"] = f"failed: {error}"
    return {**result, "cost": asdict(usage)}


def patiently[Result](work: Callable[[], Result]) -> Result:
    """Waits and tries again if the server has a problem, longer every time."""
    for seconds in PAUSES:
        try:
            return work()
        except ModelError as error:
            if not error.temporary:
                raise
            print(f"{error} Trying again in {seconds} s.", flush=True)
            time.sleep(seconds)
    return work()


def save(path: Path, value: dict[str, Any]) -> None:
    half = path.with_suffix(".half")
    half.write_text(json.dumps(value, ensure_ascii=False, indent=1))
    half.replace(path)  # so that a job that is stopped never leaves half a file


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("prompts", type=Path, help="a file like eval/prompts/dev.json")
    options.add_argument("folder", type=Path, help="where the shapes go")
    options.add_argument("--rounds", type=int, help="how often the model may improve a shape")
    options.add_argument("--seed", type=int, default=1, help="another number gives other shapes")
    options.add_argument(
        "--thinking", action="store_true", help="let the model think first, which takes longer"
    )
    options.add_argument("--only", nargs="*", help="ids of prompts")
    chosen = options.parse_args()
    prompts = json.loads(chosen.prompts.read_text())["prompts"]
    chosen.folder.mkdir(parents=True, exist_ok=True)
    todo = [p for p in prompts if not (chosen.folder / f"{p['id']}.json").exists()]
    if chosen.only:
        todo = [p for p in todo if p["id"] in chosen.only]
    with Model(load_settings()) as model:
        camera = Camera() if chosen.rounds != 0 and model.sees() else None
        if camera:
            camera.__enter__()
        try:
            for number, prompt in enumerate(todo, 1):
                how = {"seed": chosen.seed, "thinking": chosen.thinking}
                result = patiently(partial(make, model, prompt["text"], camera, chosen.rounds, **how))
                save(chosen.folder / f"{prompt['id']}.json", {"id": prompt["id"], **result})
                steps = len(result["versions"])
                print(
                    f"{number}/{len(todo)} {prompt['text']}: {result['result']}, {steps} versions", flush=True
                )
        except ModelError as error:
            raise SystemExit(f"{error} Run the same command again to continue.") from None
        finally:
            if camera:
                camera.__exit__(None, None, None)


if __name__ == "__main__":
    main()
