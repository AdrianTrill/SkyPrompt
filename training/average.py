"""Averages two trained models. The new one learned something that the old one can't do, and the old one is
surer in what both can do. A model in between often keeps the best of both.

    uv run --group train python training/average.py work/training/adapter work/training/new 0.7 work/both

0.7 means 70% of the new one.
"""

import shutil
import sys
from pathlib import Path
from typing import cast

import mlx.core as mx


def main() -> None:
    old, new, share, folder = Path(sys.argv[1]), Path(sys.argv[2]), float(sys.argv[3]), Path(sys.argv[4])
    ours, theirs = (
        cast(dict[str, mx.array], mx.load(str(path / "adapters.safetensors"))) for path in (old, new)
    )
    if ours.keys() != theirs.keys():
        raise SystemExit("These models were not trained in the same layers.")
    folder.mkdir(parents=True, exist_ok=True)
    exact = mx.float32
    mixed = {
        name: ((1 - share) * ours[name].astype(exact) + share * theirs[name].astype(exact)).astype(
            ours[name].dtype
        )
        for name in ours
    }
    mx.save_safetensors(str(folder / "adapters.safetensors"), mixed)
    shutil.copy(new / "adapter_config.json", folder)


if __name__ == "__main__":
    main()
