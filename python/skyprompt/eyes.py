"""A vision model on this Mac that looks at the drones and answers short questions. Needs an Apple chip.

The judge of the tests uses a large one. The designer uses a small one to choose between its own tries, so
that it is never judged by the eyes that helped it.
"""

import io
import math
from string import ascii_uppercase
from typing import Any

import mlx.core as mx
from mlx_vlm.generate import generate_step
from mlx_vlm.prompt_utils import apply_chat_template
from mlx_vlm.utils import load, prepare_inputs
from PIL import Image

JUDGE = "mlx-community/Qwen3-VL-8B-Instruct-4bit"
SMALL = "mlx-community/Qwen3-VL-2B-Instruct-4bit"

PICK = (
    "Drones with lights form one thing in the night sky. What do they show?\n\n{}\n\nAnswer with one letter."
)
AGREE = "Drones with lights form one thing in the night sky. Is it clearly {}? Answer with yes or no."


class Eyes:
    def __init__(self, model: str) -> None:
        self._model, self._processor = load(model)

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
        """How likely each of the prompts is what the drones show."""
        letters = list(ascii_uppercase[: len(prompts)])
        listed = "\n".join(f"{letter}. {prompt}" for letter, prompt in zip(letters, prompts, strict=True))
        return self._weigh(png, PICK.format(listed), letters)

    def agrees(self, png: bytes, prompt: str) -> float:
        """How sure it is that this is the prompt. Finer than picking, so it's good for comparing versions."""
        return self._weigh(png, AGREE.format(prompt), ["Yes", "No"])[0]
