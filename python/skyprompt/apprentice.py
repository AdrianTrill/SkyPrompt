"""Asks the small trained model on this Mac, for the tests in eval/. On the page it runs in the browser.

    PYTHONPATH=python uv run python -m skyprompt.apprentice work/site work/own --tries 4

designs a whole folder of questions, made by web/library/ask.ts. With --tries it makes several designs of
everything, and a small vision model picks the one that shows best what was asked for. It can be stopped and
continued at any time.
"""

import argparse
import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import mlx.core as mx
from mlx_lm import batch_generate, load
from mlx_lm.sample_utils import make_sampler

from skyprompt.camera import Camera
from skyprompt.eyes import SMALL, Eyes
from skyprompt.settings import ROOT

BASE = "Qwen/Qwen3-0.6B"
LANGUAGE = ROOT / "training" / "LANGUAGE.md"
# The untrained model has never seen the language, so it gets its description and these examples.
EXPLAINED = """{language}

Here are some answers:

a turtle with a palm tree on its back
a big green turtle with a round brown shell carries a small palm tree on its back
animal, walking, huge green body, tiny legs, short neck, brown shell
carrying small tree, green palm crown

caveman riding a triceratops
a caveman in orange fur with a beard rides on a big yellow triceratops with horns
person, riding laughing, orange dress, short brown beard
on the triceratops, walking

toaster
a silver toaster with two slices of brown toast that look out of the top and a black lever
object, wide silver box, two brown slice top, small black block right

Now answer in the same way, with one sentence and then the recipe, and nothing else:

{question}"""
TRAINED = ROOT / "work" / "training" / "adapter"
LONGEST = 260  # tokens, like on the page
SPARE = 1 << 30  # bytes that MLX may keep for later. Without a limit it takes all memory of the Mac


@dataclass
class Design:
    idea: str
    recipe: str
    photo: bytes
    seconds: float
    clear: float = 0  # how sure the small eyes are that it shows the prompt


class Apprentice:
    """`adapter` is what the training changed. None is the untrained model, to compare."""

    def __init__(self, adapter: Path | None = TRAINED, base: str = BASE) -> None:
        if adapter:
            if not (adapter / "adapters.safetensors").exists():
                raise FileNotFoundError(f"There is no trained model in {adapter}. See training/README.md")
            base = json.loads((adapter / "adapter_config.json").read_text())["model"]
        mx.set_cache_limit(SPARE)
        self._model, self._tokenizer = load(base, adapter_path=str(adapter) if adapter else None)[:2]

    def write(self, questions: list[str], daring: float = 0) -> list[str]:
        """One answer to every question. With daring at 0 it is always the likeliest one."""
        tokens: list[Any] = [
            self._tokenizer.apply_chat_template(
                [{"role": "user", "content": question}], add_generation_prompt=True, enable_thinking=False
            )
            for question in questions
        ]
        sampler = make_sampler(temp=daring, top_p=0.95)
        answer = batch_generate(self._model, self._tokenizer, tokens, max_tokens=LONGEST, sampler=sampler)
        return [text.strip() for text in answer.texts]


def explained(question: str) -> str:
    """The question for a model that doesn't know the language."""
    wish = question.split("\n")[0]
    return EXPLAINED.format(language=LANGUAGE.read_text(), question=wish)


def designs(apprentice: Apprentice, camera: Camera, question: str, tries: int) -> list[Design]:
    """The first design, and `tries` more daring ones, without those that came before or can't be drawn."""
    made: list[Design] = []
    start = time.perf_counter()
    for daring, count in ((0.0, 1), (0.8, tries)):
        for answer in apprentice.write([question] * count, daring) if count else []:
            try:
                idea, recipe = camera.read(answer)
                if all(recipe != other.recipe for other in made):
                    photo = camera.photo(recipe, plain=True)
                    made.append(Design(idea, recipe, photo, round(time.perf_counter() - start, 1)))
            except ValueError:
                continue
    return made


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("questions", type=Path)
    options.add_argument("folder", type=Path)
    options.add_argument("--adapter", type=Path, default=TRAINED)
    options.add_argument("--tries", type=int, default=0)
    options.add_argument("--untrained", action="store_true", help="to compare")
    chosen = options.parse_args()
    chosen.folder.mkdir(parents=True, exist_ok=True)
    apprentice = Apprentice(None if chosen.untrained else chosen.adapter)
    eyes = Eyes(SMALL) if chosen.tries else None
    with Camera() as camera:
        for asked in sorted(chosen.questions.glob("[a-z][0-9]*.json")):
            wish, path = json.loads(asked.read_text()), chosen.folder / asked.name
            if path.exists():
                continue
            question = explained(wish["question"]) if chosen.untrained else wish["question"]
            made = designs(apprentice, camera, question, chosen.tries)
            if eyes:
                for one in made:
                    one.clear = round(eyes.agrees(one.photo, wish["prompt"]), 3)
            # The first one, and the best one if that is another.
            best = max(made, key=lambda one: one.clear, default=None)
            versions = made[:1] + ([best] if best and best is not made[0] else [])
            written = [
                {"idea": v.idea, "recipe": v.recipe, "seconds": v.seconds, "clear": v.clear} for v in versions
            ]
            path.write_text(
                json.dumps({"id": wish["id"], "prompt": wish["prompt"], "versions": written}, indent=1)
            )
            print(f"{wish['prompt']}: {written[0]['idea'] if written else 'nothing'}", flush=True)


if __name__ == "__main__":
    main()
