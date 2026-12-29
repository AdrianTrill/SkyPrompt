"""Your model's settings, from .env or from environment variables, which win.

The address is private. Nothing here ever prints it, and Settings hides it when printed.
"""

import os
import re
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class SettingsError(Exception):
    """Says what is missing in .env."""


@dataclass(frozen=True)
class Settings:
    model: str
    base_url: str = field(repr=False)
    api_key: str = field(default="", repr=False)
    private_words: tuple[str, ...] = field(default=(), repr=False)
    input_price: float = 0.0  # US dollars per million tokens
    output_price: float = 0.0

    def cost(self, input_tokens: int, output_tokens: int) -> float:
        return (input_tokens * self.input_price + output_tokens * self.output_price) / 1e6


def read_env(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if match := re.match(r"\s*(?:export\s+)?(\w+)\s*=\s*(.*?)\s*$", line):
            values[match[1]] = match[2].strip("'\"")
    return values


def load_settings(path: Path = ROOT / ".env") -> Settings:
    values = read_env(path) if path.exists() else {}
    values |= {name: value for name, value in os.environ.items() if name.startswith("LLM_") and value}
    if not values.get("LLM_BASE_URL") or not values.get("LLM_MODEL"):
        raise SettingsError(
            "LLM_BASE_URL and LLM_MODEL are missing. Copy .env.example to .env and fill them in."
        )
    return Settings(
        model=values["LLM_MODEL"],
        base_url=values["LLM_BASE_URL"].rstrip("/"),
        api_key=values.get("LLM_API_KEY", ""),
        private_words=tuple(w.strip() for w in values.get("LLM_PRIVATE_WORDS", "").split(",") if w.strip()),
        input_price=float(values.get("LLM_INPUT_PRICE") or 0),
        output_price=float(values.get("LLM_OUTPUT_PRICE") or 0),
    )
