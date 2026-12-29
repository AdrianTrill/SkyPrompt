"""The ten answers a judge chooses from, fixed before any shape exists.

The nine wrong answers come from the same kind of prompt (plain or odd), so an odd
prompt can't be guessed just because it is the only strange one on the list.
"""

import json
from hashlib import sha256
from pathlib import Path

SEED = "skyprompt-final-v1"
PROMPTS = Path(__file__).parent / "prompts"


def load(name: str) -> list[dict[str, str]]:
    prompts: list[dict[str, str]] = json.loads((PROMPTS / f"{name}.json").read_text())["prompts"]
    return prompts


def choices(prompts: list[dict[str, str]], prompt_id: str) -> list[str]:
    """Ten prompt ids in a fixed random order. Hashes keep this the same in any language."""
    kind = next(p["kind"] for p in prompts if p["id"] == prompt_id)
    others = [p["id"] for p in prompts if p["kind"] == kind and p["id"] != prompt_id]
    if len(others) < 9:  # the development set is too small for that
        others = [p["id"] for p in prompts if p["id"] != prompt_id]
    order = {other: sha256(f"{SEED}/{prompt_id}/{other}".encode()).digest() for other in others}
    ten = [prompt_id, *sorted(others, key=order.__getitem__)[:9]]
    return sorted(ten, key=lambda i: sha256(f"{SEED}/order/{prompt_id}/{i}".encode()).digest())
