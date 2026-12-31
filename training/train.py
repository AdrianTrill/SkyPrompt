"""Trains the small model. mlx-lm does the work, with one change: it keeps an exact copy of the weights.

    uv run --group train python training/train.py --config training/config.yaml

The model computes with 16 bits, which is fast. But such a number can only change in steps of about 0.8%, and
most learning steps are smaller, so they would be rounded away. Here they add up in 32 bits.
"""

from typing import Any, cast

import mlx.core as mx
import mlx.optimizers as optim
from mlx_lm import lora


class ExactAdamW(optim.AdamW):
    def apply_single(self, gradient: mx.array, parameter: mx.array, state: dict[str, Any]) -> mx.array:
        # MLX prepares the state from the gradients. The weights are first here in the first step.
        exact = state.get("exact", parameter.astype(mx.float32))
        state["exact"] = super().apply_single(gradient.astype(mx.float32), exact, state)
        return cast(mx.array, state["exact"]).astype(parameter.dtype)


if __name__ == "__main__":
    optim.AdamW = ExactAdamW  # type: ignore[misc]  # mlx-lm takes the optimizer with this name
    lora.main()
