"""Turns the trained model into files that WebLLM can run in a browser.

    uv run --group train python training/to_browser.py work/training/adapter work/browser/model

WebLLM reads 4-bit weights: 32 numbers in a row share one scale, and each becomes a whole number from -7 to 7.
MLC, who make WebLLM, publish the original Qwen3 in this form. This takes their list of tensors and fills it
with our weights. With --check it converts the original model instead and compares the result with theirs.
"""

import argparse
import hashlib
import json
import re
import shutil
import urllib.request
from pathlib import Path
from typing import Any

import mlx.core as mx
import numpy as np
from huggingface_hub import hf_hub_download, snapshot_download
from numpy.typing import NDArray

SMALL_FILES = ["mlc-chat-config.json", "tokenizer.json", "tokenizer_config.json", "vocab.json", "merges.txt"]
GROUP = 32
LARGEST = 7  # -7 to 7 are 15 of the 16 numbers that 4 bits can have
# WebLLM joins matrices that are used together.
JOINED = {"gate_up_proj": ["gate_proj", "up_proj"], "c_attn": ["q_proj", "k_proj", "v_proj"]}
# The program that computes with the weights. It has to fit to the version of WebLLM in web/package.json.
PROGRAMS = (
    "https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/"
    "web-llm-models/v0_2_87/base/{}-q4f16_1_cs1k-webgpu.wasm"
)
Matrix = NDArray[np.float32]


def quantize(weight: Matrix) -> tuple[NDArray[np.uint32], NDArray[np.float16]]:
    groups = weight.reshape(weight.shape[0], -1, GROUP)
    scale = (np.abs(groups).max(-1) / LARGEST).astype(np.float16)
    safe = np.where(scale == 0, 1, scale).astype(np.float32)[..., None]
    whole = np.clip(np.floor(groups / safe + LARGEST + 0.5), 0, 2 * LARGEST).astype(np.uint32)
    eight = whole.reshape(weight.shape[0], -1, 8) << (4 * np.arange(8, dtype=np.uint32))
    return np.bitwise_or.reduce(eight, -1), scale


def restore(packed: NDArray[np.uint32], scale: NDArray[np.float16]) -> Matrix:
    whole = (packed[..., None] >> (4 * np.arange(8, dtype=np.uint32))) & 15
    groups = whole.reshape(len(packed), -1, GROUP).astype(np.float32) - LARGEST
    return (groups * scale.astype(np.float32)[..., None]).reshape(len(packed), -1)


def trained(base: str, adapter: Path | None) -> dict[str, mx.array]:
    """The weights of the original model, with the trained ones in their place."""
    folder = Path(snapshot_download(base, allow_patterns=["*.safetensors", "*.json"]))
    weights: dict[str, mx.array] = {}
    for file in sorted(folder.glob("*.safetensors")):
        weights.update(mx.load(str(file)))
    if adapter is None:
        return weights
    learned = mx.load(str(adapter / "adapters.safetensors"))
    config = json.loads((adapter / "adapter_config.json").read_text())
    scale = (config.get("lora_parameters") or {}).get("scale", 0)
    for name, value in learned.items():
        if name.endswith(".lora_a"):
            key = name.removesuffix(".lora_a")
            change = scale * (value @ learned[f"{key}.lora_b"]).T
            weights[f"{key}.weight"] = weights[f"{key}.weight"].astype(mx.float32) + change
        elif not name.endswith(".lora_b"):
            weights[name] = value
    return weights


def tensor(weights: dict[str, mx.array], name: str) -> Matrix:
    """A matrix by its name in WebLLM."""
    joined = next((parts for whole, parts in JOINED.items() if f".{whole}." in name), None)
    whole = next((w for w in JOINED if f".{w}." in name), "")
    names = [name.replace(whole, part) for part in joined] if joined else [name]
    return np.concatenate([np.array(weights[n].astype(mx.float32)) for n in names])


def convert(weights: dict[str, mx.array], template: Path, out: Path) -> dict[str, NDArray[Any]]:
    cache = json.loads((template / "tensor-cache.json").read_text())
    out.mkdir(parents=True, exist_ok=True)
    ready: dict[str, NDArray[Any]] = {}
    for shard in cache["records"]:
        data = bytearray()
        for record in shard["records"]:
            name = record["name"]
            if name not in ready:
                source = tensor(weights, re.sub(r"\.q_(weight|scale)$", ".weight", name))
                if name.endswith((".q_weight", ".q_scale")):
                    key = name.rsplit(".", 1)[0]
                    ready[f"{key}.q_weight"], ready[f"{key}.q_scale"] = quantize(source)
                else:
                    ready[name] = source.astype(np.float16)
            value = ready[name]
            if list(value.shape) != record["shape"] or value.nbytes != record["nbytes"]:
                raise ValueError(f"{name} has the shape {value.shape}, but WebLLM needs {record['shape']}")
            data += value.tobytes()
        shard["md5sum"] = hashlib.md5(data).hexdigest()
        (out / shard["dataPath"]).write_bytes(data)
    for name in ("tensor-cache.json", "ndarray-cache.json"):
        (out / name).write_text(json.dumps(cache))
    return ready


def check(weights: dict[str, mx.array], ours: dict[str, NDArray[Any]], template: Path) -> None:
    """Is our conversion of the original model as close to it as the official one?"""
    cache = json.loads((template / "tensor-cache.json").read_text())
    theirs: dict[str, NDArray[Any]] = {}
    for shard in cache["records"]:
        data = (template / shard["dataPath"]).read_bytes()
        for r in shard["records"]:
            part = data[r["byteOffset"] : r["byteOffset"] + r["nbytes"]]
            theirs[r["name"]] = np.frombuffer(part, np.dtype(r["dtype"])).reshape(r["shape"])
    same, errors = [], []
    for name in (n for n in theirs if n.endswith(".q_weight")):
        key = name.removesuffix(".q_weight")
        original = tensor(weights, f"{key}.weight")
        restored = [restore(m[name], m[f"{key}.q_scale"]) for m in (ours, theirs)]
        errors.append([float(np.square(r - original).mean()) for r in restored])
        shifts = 4 * np.arange(8, dtype=np.uint32)
        nibbles = [(m[name][..., None] >> shifts) & 15 for m in (ours, theirs)]
        same.append(float((nibbles[0] == nibbles[1]).mean()))
    ours_wrong, theirs_wrong = np.mean(errors, 0)
    print(f"{np.mean(same):.2%} of the numbers are the same as in the official file")
    print(f"mean squared error: ours {ours_wrong:.4e}, official {theirs_wrong:.4e}")


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("adapter", type=Path, nargs="?")
    options.add_argument("out", type=Path, nargs="?")
    options.add_argument("--check", metavar="MODEL", help="Qwen/Qwen3-0.6B or Qwen/Qwen3-1.7B")
    chosen = options.parse_args()
    if chosen.check:
        base, adapter, out = chosen.check, None, Path("work/browser/check")
    else:
        adapter, out = chosen.adapter, chosen.out
        base = json.loads((adapter / "adapter_config.json").read_text())["model"]
    official = f"mlc-ai/{base.split('/')[1]}-q4f16_1-MLC"
    small = ["*.json", "merges.txt"]
    template = Path(snapshot_download(official, allow_patterns=None if chosen.check else small))
    weights = trained(base, adapter)
    ours = convert(weights, template, out)
    for name in (
        "mlc-chat-config.json",
        "tokenizer.json",
        "tokenizer_config.json",
        "vocab.json",
        "merges.txt",
    ):
        (out / name).unlink(missing_ok=True)  # the cache of Hugging Face is read-only, and so is a copy of it
        shutil.copy(hf_hub_download(official, name), out / name)
    # The model was trained without a system message, so WebLLM must not add one.
    config = json.loads((out / "mlc-chat-config.json").read_text())
    config["conv_template"] |= {"system_template": "", "system_message": ""}
    (out / "mlc-chat-config.json").write_text(json.dumps(config, indent=2))
    program = PROGRAMS.format(base.split("/")[1])
    urllib.request.urlretrieve(program, out / "model.wasm")
    size = sum(file.stat().st_size for file in out.glob("*.bin"))
    print(f"{out}: {size / 1e6:.0f} MB")
    if chosen.check:
        check(weights, ours, template)


if __name__ == "__main__":
    main()
