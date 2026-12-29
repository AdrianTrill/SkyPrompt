"""An independent judge: Qwen3-VL-8B sees nothing but the drones and picks one of ten prompts.

It didn't design the shapes and isn't told who did. Needs a Mac with an Apple chip:

    uv sync --group judge
    uv run python eval/judge.py dev work/dev

Judges every version of every shape in a folder of skyprompt.batch, and keeps the answers next to them in
judged.json. Can stop and continue at any time.
"""

import argparse
import hashlib
import io
import json
import math
from pathlib import Path
from string import ascii_uppercase
from typing import Any

import choices
import mlx.core as mx
from mlx_vlm.generate import generate_step
from mlx_vlm.prompt_utils import apply_chat_template
from mlx_vlm.utils import load, prepare_inputs
from PIL import Image
from skyprompt.camera import Camera
from skyprompt.shape import parse_shape

MODEL = "mlx-community/Qwen3-VL-8B-Instruct-4bit"
PICK = (
    "Drones with lights form one thing in the night sky. What do they show?\n\n{}\n\nAnswer with one letter."
)
AGREE = "Drones with lights form one thing in the night sky. Is it clearly {}? Answer with yes or no."


class Judge:
    def __init__(self) -> None:
        self._model, self._processor = load(MODEL)

    def _weigh(self, png: bytes, question: str, answers: list[str]) -> list[float]:
        """How likely each of these one-word answers is, compared with the others."""
        prompt = apply_chat_template(self._processor, self._model.config, question, num_images=1)
        image = Image.open(io.BytesIO(png)).convert("RGB")
        inputs: dict[str, Any] = prepare_inputs(self._processor, images=[image], prompts=prompt)
        known = [inputs.pop(name) for name in ("input_ids", "pixel_values", "attention_mask")]
        tokens, pixels, mask = known
        _, scores = next(iter(generate_step(tokens, self._model, pixels, mask, max_tokens=1, **inputs)))
        encode = self._processor.tokenizer.encode
        weights = [math.exp(float(scores[encode(word, add_special_tokens=False)[0]])) for word in answers]
        mx.clear_cache()
        return [weight / sum(weights) for weight in weights]

    def pick(self, png: bytes, prompts: list[str]) -> list[float]:
        letters = list(ascii_uppercase[: len(prompts)])
        listed = "\n".join(f"{letter}. {prompt}" for letter, prompt in zip(letters, prompts, strict=True))
        return self._weigh(png, PICK.format(listed), letters)

    def agrees(self, png: bytes, prompt: str) -> float:
        """How sure it is that this is the prompt. Finer than picking, so it's good for comparing versions."""
        return self._weigh(png, AGREE.format(prompt), ["Yes", "No"])[0]


def photograph(folder: Path) -> dict[tuple[str, int], bytes]:
    photos = {}
    with Camera() as camera:
        for path in sorted(folder.glob("[a-z][0-9]*.json")):
            made = json.loads(path.read_text())
            for number, version in enumerate(made["versions"]):
                photos[made["id"], number] = camera.photo(parse_shape(version["shape"]), plain=True)
    return photos


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("prompts", choices=["dev", "final"])
    options.add_argument("folders", type=Path, nargs="+")
    options.add_argument(
        "--only", choices=["all", "ends"], default="all", help="ends: first and last version"
    )
    chosen = options.parse_args()
    prompts = choices.load(chosen.prompts)
    # All photos come first, so that Chrome is closed before the vision model needs the memory.
    folders = {folder: photograph(folder) for folder in chosen.folders}
    judge = Judge()
    for folder, photos in folders.items():
        print(f"{folder}:")
        judge_folder(judge, prompts, folder / "judged.json", photos, chosen.only)


def judge_folder(
    judge: Judge, prompts: list[dict[str, str]], path: Path, photos: dict[tuple[str, int], bytes], only: str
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
