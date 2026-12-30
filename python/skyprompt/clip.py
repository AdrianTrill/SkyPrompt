"""CLIP on this Mac: says how well a picture and a text fit together. It is much smaller than a vision model
that answers questions, and looks at hundreds of pictures per second. Needs an Apple chip.

Radford et al., "Learning transferable visual models from natural language supervision", 2021.
"""

import json
from collections.abc import Sequence
from pathlib import Path
from typing import cast

import mlx.core as mx
import numpy as np
from huggingface_hub import snapshot_download
from numpy.typing import NDArray
from PIL import Image
from transformers import AutoTokenizer

SMALL = "laion/CLIP-ViT-B-32-laion2B-s34B-b79K"
LARGE = "openai/clip-vit-large-patch14"
MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32)
SPREAD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)
Vectors = NDArray[np.float32]


class Clip:
    def __init__(self, name: str = SMALL) -> None:
        folder = Path(snapshot_download(name, allow_patterns=["*.json", "*.txt", "model.safetensors"]))
        self._config = json.loads((folder / "config.json").read_text())
        weights = cast(dict[str, mx.array], mx.load(str(folder / "model.safetensors")))
        self._weights = {k: v.astype(mx.float16) if v.dtype == mx.float32 else v for k, v in weights.items()}
        self._tokenizer = AutoTokenizer.from_pretrained(name)
        self.size = int(self._config["vision_config"].get("image_size", 224))

    def _layers(self, x: mx.array, side: str, mask: mx.array | None) -> mx.array:
        w, config = self._weights, self._config[f"{side}_config"]
        width = x.shape[-1]
        heads = config.get("num_attention_heads", 12 if side == "vision" else 8)
        quick = config.get("hidden_act", "quick_gelu") == "quick_gelu"

        def linear(name: str, value: mx.array) -> mx.array:
            return value @ w[f"{name}.weight"].T + w[f"{name}.bias"]

        def norm(name: str, value: mx.array) -> mx.array:
            return mx.fast.layer_norm(value, w[f"{name}.weight"], w[f"{name}.bias"], 1e-5)

        for i in range(config.get("num_hidden_layers", 12)):
            here = f"{side}_model.encoder.layers.{i}"
            y = norm(f"{here}.layer_norm1", x)
            parts = [
                linear(f"{here}.self_attn.{part}_proj", y).reshape(*y.shape[:2], heads, width // heads)
                for part in "qkv"
            ]
            q, k, v = (part.transpose(0, 2, 1, 3) for part in parts)
            seen = mx.fast.scaled_dot_product_attention(q, k, v, scale=(width // heads) ** -0.5, mask=mask)
            x = x + linear(f"{here}.self_attn.out_proj", seen.transpose(0, 2, 1, 3).reshape(x.shape))
            y = linear(f"{here}.mlp.fc1", norm(f"{here}.layer_norm2", x))
            x = x + linear(
                f"{here}.mlp.fc2", y * (mx.sigmoid(1.702 * y) if quick else (1 + mx.erf(y / 2**0.5)) / 2)
            )
        return x

    @staticmethod
    def _unit(x: mx.array) -> Vectors:
        x = x.astype(mx.float32)
        return np.array(x / mx.linalg.norm(x, axis=-1, keepdims=True))

    def texts(self, texts: Sequence[str]) -> Vectors:
        """One row per text. Rows of texts and pictures that fit together point in a similar direction."""
        w, out = self._weights, []
        for start in range(0, len(texts), 256):
            batch = self._tokenizer(
                list(texts[start : start + 256]), padding="max_length", truncation=True, max_length=77
            )
            ids = np.array(batch["input_ids"])
            x = w["text_model.embeddings.token_embedding.weight"][mx.array(ids)]
            x = x + w["text_model.embeddings.position_embedding.weight"][: ids.shape[1]]
            mask = mx.triu(mx.full((ids.shape[1],) * 2, -mx.inf, x.dtype), 1)
            x = self._layers(x, "text", mask)
            last = w["text_model.final_layer_norm.weight"], w["text_model.final_layer_norm.bias"]
            x = mx.fast.layer_norm(x, *last, 1e-5)
            ends = mx.array((ids == self._tokenizer.eos_token_id).argmax(-1))
            out.append(self._unit(x[mx.arange(len(ids)), ends] @ w["text_projection.weight"].T))
        return np.concatenate(out)

    def pictures(self, pictures: Sequence[Image.Image]) -> Vectors:
        w, out = self._weights, []
        for start in range(0, len(pictures), 64):
            some = [p.convert("RGB").resize((self.size,) * 2) for p in pictures[start : start + 64]]
            pixels = (np.stack([np.asarray(p, np.float32) for p in some]) / 255 - MEAN) / SPREAD
            kernel = w["vision_model.embeddings.patch_embedding.weight"]
            if kernel.shape[1] == 3:  # PyTorch puts the colors first, MLX last
                kernel = kernel.transpose(0, 2, 3, 1)
            x = mx.conv2d(mx.array(pixels).astype(kernel.dtype), kernel, stride=kernel.shape[1])
            x = x.reshape(len(some), -1, x.shape[-1])
            first = mx.broadcast_to(w["vision_model.embeddings.class_embedding"], (len(some), 1, x.shape[-1]))
            x = mx.concatenate([first, x], 1) + w["vision_model.embeddings.position_embedding.weight"]
            before = w["vision_model.pre_layrnorm.weight"], w["vision_model.pre_layrnorm.bias"]
            x = self._layers(mx.fast.layer_norm(x, *before, 1e-5), "vision", None)[:, 0]
            after = w["vision_model.post_layernorm.weight"], w["vision_model.post_layernorm.bias"]
            x = mx.fast.layer_norm(x, *after, 1e-5) @ w["visual_projection.weight"].T
            out.append(self._unit(x))
        return np.concatenate(out)
