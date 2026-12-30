"""The small model that was trained on this Mac: 0.6 billion numbers that turn words into recipes.

It can't see, and its first try isn't always its best. So it makes several, every one is photographed on the
real page, and a small vision model picks the one that shows best what was asked for. It also knows little
about the world. If it was trained with the recipes of the closest known shapes, it gets them here too.

    uv run python -m skyprompt.apprentice work/closest-dev work/own

designs a whole folder of questions, made by web/library/ask.ts. It can be stopped and continued at any time.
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


def check_trained(adapter: Path = TRAINED) -> None:
    if not (adapter / "adapters.safetensors").exists():
        raise FileNotFoundError(f"There is no trained model in {adapter}. See training/README.md")


class Apprentice:
    """`adapter` is what the training changed. None is the untrained model, to compare."""

    def __init__(self, adapter: Path | None = TRAINED) -> None:
        if adapter:
            check_trained(adapter)
        self._model, self._tokenizer = load(BASE, adapter_path=str(adapter) if adapter else None)[:2]
        config = json.loads((adapter / "adapter_config.json").read_text()) if adapter else {}
        self.wants_examples = bool(config.get("examples"))

    def write(self, question: str, count: int = 1, daring: float = 0) -> list[str]:
        """Writes some recipes. With daring at 0 it is always the one that it finds likeliest."""
        message = [{"role": "user", "content": question}]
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
    question: str = "",
    count: int = TRIES,
    stopped: Callable[[], bool] = lambda: False,
) -> Iterator[Try]:
    """Yields the first recipe that works, and later a better one if the eyes find one."""

    seen: set[str] = set()

    def photograph(recipe: str) -> Try | None:
        """None if it isn't a recipe, if the drones don't fit, or if it came before."""
        try:
            mended = camera.mend(recipe)
            if mended in seen:
                return None
            seen.add(mended)
            return Try(mended, camera.photo(mended, plain=True))
        except ValueError:
            return None

    asked = question if question and apprentice.wants_examples else prompt
    first = photograph(apprentice.write(asked)[0])
    if first:
        yield first
    if eyes is None or stopped():
        return
    made = [first, *map(photograph, apprentice.write(asked, count, daring=0.8))]
    good = [one for one in made if one]
    for one in good:
        if stopped():
            return
        one.clear = eyes.agrees(one.photo, prompt)
    best = max(good, key=lambda one: one.clear, default=None)
    if best and best is not first:
        yield best


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("questions", type=Path)
    options.add_argument("folder", type=Path)
    options.add_argument("--adapter", type=Path, default=TRAINED)
    chosen = options.parse_args()
    chosen.folder.mkdir(parents=True, exist_ok=True)
    apprentice, eyes = Apprentice(chosen.adapter), Eyes(SMALL)
    with Camera() as camera:
        for asked in sorted(chosen.questions.glob("[a-z][0-9]*.json")):
            wish, path = json.loads(asked.read_text()), chosen.folder / asked.name
            if path.exists():
                continue
            start, made, seconds = time.perf_counter(), [], []
            for one in tries(apprentice, camera, eyes, wish["prompt"], wish["question"]):
                made.append(one)
                seconds.append(round(time.perf_counter() - start, 1))
            versions = [
                {"recipe": one.recipe, "seconds": took, "clear": round(one.clear, 3)}
                for one, took in zip(made, seconds, strict=True)
            ]
            path.write_text(
                json.dumps({"id": wish["id"], "prompt": wish["prompt"], "versions": versions}, indent=1)
            )
            print(f"{wish['prompt']}: {len(versions)} versions", flush=True)


if __name__ == "__main__":
    main()
