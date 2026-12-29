"""The small model that was trained on this Mac: 0.6 billion numbers that turn words into recipes.

It can't see, and its first try isn't always its best. So it makes several, every one is photographed on the
real page, and a small vision model picks the one that shows best what was asked for.

    uv run python -m skyprompt.apprentice eval/prompts/dev.json work/own

designs a whole list of prompts. It can be stopped and continued at any time.
"""

import argparse
import json
import time
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from mlx_lm import batch_generate, load
from mlx_lm.sample_utils import make_sampler

from skyprompt.camera import Camera
from skyprompt.eyes import SMALL, Eyes
from skyprompt.settings import ROOT

BASE = "Qwen/Qwen3-0.6B"
TRAINED = ROOT / "work" / "training" / "adapter"
LONGEST = 700  # tokens. The longest recipe in the training data has about 600
TRIES = 4  # after the first one


@dataclass
class Try:
    recipe: str
    photo: bytes
    clear: float = 0  # how sure the small eyes are that it shows the prompt


class Apprentice:
    """`adapter` is what the training changed. None is the untrained model, to compare."""

    def __init__(self, adapter: Path | None = TRAINED) -> None:
        if adapter and not (adapter / "adapters.safetensors").exists():
            raise FileNotFoundError(f"There is no trained model in {adapter}. See training/README.md")
        self._model, self._tokenizer = load(BASE, adapter_path=str(adapter) if adapter else None)[:2]

    def write(self, prompt: str, count: int = 1, daring: float = 0) -> list[str]:
        """Writes some recipes. With daring at 0 it is always the one that it finds likeliest."""
        message = [{"role": "user", "content": prompt}]
        tokens: Any = self._tokenizer.apply_chat_template(
            message, add_generation_prompt=True, enable_thinking=False
        )
        answer = batch_generate(
            self._model,
            self._tokenizer,
            [tokens] * count,
            max_tokens=LONGEST,
            sampler=make_sampler(temp=daring, top_p=0.95),
        )
        return [text.strip() for text in answer.texts]


def tries(
    apprentice: Apprentice,
    camera: Camera,
    eyes: Eyes | None,
    prompt: str,
    count: int = TRIES,
    stopped: Callable[[], bool] = lambda: False,
) -> Iterator[Try]:
    """Yields the first recipe that works, and later a better one if the eyes find one."""

    def photograph(recipe: str) -> Try | None:
        try:
            return Try(recipe, camera.photo(recipe, plain=True))
        except ValueError:  # it isn't a recipe, or the drones don't fit
            return None

    first = photograph(apprentice.write(prompt)[0])
    if first:
        yield first
    if eyes is None or stopped():
        return
    recipes = dict.fromkeys(apprentice.write(prompt, count, daring=0.8))  # without what came twice
    made = [
        one for recipe in recipes if (one := photograph(recipe)) and one.recipe != (first and first.recipe)
    ]
    for one in [*([first] if first else []), *made]:
        if stopped():
            return
        one.clear = eyes.agrees(one.photo, prompt)
    best = max([*([first] if first else []), *made], key=lambda one: one.clear, default=None)
    if best and best is not first:
        yield best


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("prompts", type=Path)
    options.add_argument("folder", type=Path)
    options.add_argument("--adapter", type=Path, default=TRAINED)
    chosen = options.parse_args()
    chosen.folder.mkdir(parents=True, exist_ok=True)
    apprentice, eyes = Apprentice(chosen.adapter), Eyes(SMALL)
    with Camera() as camera:
        for wish in json.loads(chosen.prompts.read_text())["prompts"]:
            path = chosen.folder / f"{wish['id']}.json"
            if path.exists():
                continue
            start, versions = time.perf_counter(), []
            for made in tries(apprentice, camera, eyes, wish["text"]):
                seconds = round(time.perf_counter() - start, 1)
                versions.append({"recipe": made.recipe, "seconds": seconds, "clear": round(made.clear, 3)})
            path.write_text(
                json.dumps({"id": wish["id"], "prompt": wish["text"], "versions": versions}, indent=1)
            )
            print(f"{wish['text']}: {len(versions)} versions", flush=True)


if __name__ == "__main__":
    main()
