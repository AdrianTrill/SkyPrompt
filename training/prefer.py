"""The small model learns from its own practice. Of two drawings for the same wish, CLIP likes one clearly
better, and the model learns to write that one more often. Nobody has to know the right answer for this.

    uv run --group train python training/prefer.py work/practice/best.jsonl --out work/preferred

This is Direct Preference Optimization (Rafailov et al., 2023).
"""

import argparse
import json
import random
import shutil
import time
from functools import partial
from pathlib import Path
from typing import Any

import mlx.core as mx
import mlx.nn as nn
import mlx.optimizers as optim
import numpy as np
from choose import cheats
from mlx.nn.utils import value_and_grad
from mlx.utils import tree_flatten
from mlx_lm import load
from skyprompt.settings import ROOT
from train import ExactAdamW

APART = 0.04  # how much better a drawing has to fit its wish. CLIP is a good judge only of clear differences
EACH = 3  # pairs per wish
LONGER = 1.15  # the better one may only be a little longer, or the model learns to write more and more
LAYERS = 14  # the upper half, like in config.yaml
LONGEST = 360  # tokens


def choose_pairs(rows: list[dict[str, Any]]) -> list[tuple[str, str, str]]:
    """The question, a better answer and a worse one."""
    chance = random.Random(7)
    out: list[tuple[str, str, str]] = []
    for row in rows:
        tries = [one for one in row["tries"] if not cheats(row["wish"], one["recipe"])]
        pairs = [
            (a, b)
            for a in tries
            for b in tries
            if a["alike"] >= b["alike"] + APART and len(a["recipe"]) <= LONGER * len(b["recipe"])
        ]
        chance.shuffle(pairs)
        # Most useful are mistakes in what the model finds likeliest, because that is what everybody sees.
        pairs.sort(key=lambda pair: not pair[1]["first"])
        for a, b in pairs[:EACH]:
            better, worse = (f"{one['idea']}\n{one['recipe']}" for one in (a, b))
            out.append((row["question"], better, worse))
    chance.shuffle(out)
    return out


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("practice", type=Path, nargs="+")
    options.add_argument("--adapter", type=Path, default=ROOT / "work" / "training" / "adapter")
    options.add_argument("--out", type=Path, default=ROOT / "work" / "preferred")
    options.add_argument("--rate", type=float, default=6e-6)
    options.add_argument("--strength", type=float, default=0.1, help="lower means that it may change more")
    options.add_argument("--rounds", type=int, default=2)
    options.add_argument("--batch", type=int, default=8)
    chosen = options.parse_args()
    rows = [json.loads(line) for file in chosen.practice for line in file.read_text().splitlines()]
    pairs = choose_pairs(rows)
    base = json.loads((chosen.adapter / "adapter_config.json").read_text())["model"]
    model, tokenizer = load(base, adapter_path=str(chosen.adapter))[:2]
    mx.set_cache_limit(1 << 30)

    def tokens(question: str, answer: str) -> tuple[list[int], int]:
        asked = [{"role": "user", "content": question}]
        full = tokenizer.apply_chat_template([*asked, {"role": "assistant", "content": answer}])
        start = tokenizer.apply_chat_template(asked, add_generation_prompt=True, enable_thinking=False)
        return full, len(start)

    ready = [(tokens(q, good), tokens(q, bad)) for q, good, bad in pairs]
    ready = [pair for pair in ready if max(len(ids) for ids, _ in pair) <= LONGEST]
    ready.sort(key=lambda pair: max(len(ids) for ids, _ in pair))  # similar lengths go together
    batches = [ready[at : at + chosen.batch] for at in range(0, len(ready), chosen.batch)]

    def arrays(batch: list[Any]) -> tuple[mx.array, mx.array]:
        """First the better answers, then the worse ones in the same order. The mask marks their tokens."""
        some = [pair[0] for pair in batch] + [pair[1] for pair in batch]
        wide = max(len(ids) for ids, _ in some)
        ids, mask = np.zeros((len(some), wide), np.int32), np.zeros((len(some), wide - 1), np.float32)
        for i, (text, start) in enumerate(some):
            ids[i, : len(text)] = text
            mask[i, start - 1 : len(text) - 1] = 1
        return mx.array(ids), mx.array(mask)

    def likely(ids: mx.array, mask: mx.array) -> mx.array:
        """How likely the model finds every answer, as a logarithm."""
        logits = model(ids[:, :-1]).astype(mx.float32)
        return -(nn.losses.cross_entropy(logits, ids[:, 1:]) * mask).sum(-1)

    data = [arrays(batch) for batch in batches]
    before = []
    for ids, mask in data:
        before.append(likely(ids, mask))
        mx.eval(before[-1])
    print(f"{len(ready)} pairs of {len(rows)} wishes, {len(batches)} batches", flush=True)

    model.freeze()
    for layer in model.layers[-LAYERS:]:
        layer.unfreeze()
    steps = chosen.rounds * len(batches)
    rate = optim.join_schedules(
        [optim.linear_schedule(0, chosen.rate, 20), optim.cosine_decay(chosen.rate, max(1, steps - 20))], [20]
    )
    optimizer = ExactAdamW(rate, weight_decay=0.0)

    def loss(ids: mx.array, mask: mx.array, first: mx.array) -> tuple[mx.array, mx.array]:
        change = likely(ids, mask) - first
        half = len(ids) // 2
        prefers = change[:half] - change[half:]
        return mx.logaddexp(mx.array(0.0), -chosen.strength * prefers).mean(), (prefers > 0).mean()

    state = [model.state, optimizer.state]

    @partial(mx.compile, inputs=state, outputs=state)
    def step(ids: mx.array, mask: mx.array, first: mx.array) -> tuple[mx.array, mx.array]:
        (value, right), gradients = value_and_grad(model, loss)(ids, mask, first)
        gradients, _ = optim.clip_grad_norm(gradients, 1.0)
        optimizer.update(model, gradients)
        return value, right

    model.train()
    order = random.Random(3)
    start, done, seen = time.perf_counter(), 0, []
    for _ in range(chosen.rounds):
        for i in order.sample(range(len(data)), len(data)):
            value, right = step(*data[i], before[i])
            mx.eval(state)
            seen.append((value.item(), right.item()))
            done += 1
            if done % 20 == 0:
                value, right = np.mean(seen[-20:], 0)
                minutes = (time.perf_counter() - start) / 60
                print(
                    f"{done} of {steps}: loss {value:.3f}, prefers the better one in {right:.0%}, "
                    f"{minutes:.1f} minutes",
                    flush=True,
                )
    chosen.out.mkdir(parents=True, exist_ok=True)
    mx.save_safetensors(
        str(chosen.out / "adapters.safetensors"), dict(tree_flatten(model.trainable_parameters()))
    )
    shutil.copy(chosen.adapter / "adapter_config.json", chosen.out / "adapter_config.json")


if __name__ == "__main__":
    main()
