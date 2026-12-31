"""The optimizer of the training has to learn what 16 bits would round away."""

import sys

import pytest
from skyprompt.settings import ROOT

mx = pytest.importorskip("mlx.core")  # only on a Mac with an Apple chip
pytest.importorskip("mlx_lm")
sys.path.insert(0, str(ROOT / "training"))


def moved(exact: bool, bits: str, steps: int = 200) -> float:
    """How far a weight gets in many small steps in the same direction."""
    import mlx.optimizers as optim
    from train import ExactAdamW

    optimizer = (ExactAdamW if exact else optim.AdamW)(5e-6, weight_decay=0.0)
    start = mx.full((4, 4), 0.03, getattr(mx, bits))
    model = {"weight": start}
    for _ in range(steps):
        model = optimizer.apply_gradients({"weight": mx.ones_like(start)}, model)
        mx.eval(model, optimizer.state)
    assert model["weight"].dtype == start.dtype
    return float((start - model["weight"])[0, 0].item())


def test_small_steps_add_up() -> None:
    wanted = moved(exact=False, bits="float32")
    assert moved(exact=False, bits="bfloat16") < 0.8 * wanted
    assert moved(exact=True, bits="bfloat16") == pytest.approx(wanted, rel=0.05)
