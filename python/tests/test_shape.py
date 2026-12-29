"""The shape format in Python, against the same examples as the page."""

import json
from pathlib import Path
from typing import Any

import pytest
from skyprompt.core import form
from skyprompt.shape import ShapeError, json_schema, parse_shape, read_shape

ROOT = Path(__file__).resolve().parents[2]
EXAMPLES: dict[str, list[dict[str, Any]]] = json.loads((ROOT / "tests" / "shapes.json").read_text())
SHIPPED = sorted((ROOT / "web" / "src" / "shapes").glob("*.json"))


def fingerprint(data: bytes) -> int:
    value = 2166136261
    for byte in data:
        value = (value ^ byte) * 16777619 & 0xFFFFFFFF
    return value


@pytest.mark.parametrize("example", EXAMPLES["valid"], ids=lambda e: e["why"])
def test_same_drone_positions_as_the_page(example: dict[str, Any]) -> None:
    formation = form(parse_shape(example["shape"]), 500)
    assert formation is not None
    assert fingerprint(formation.spots.tobytes()) == example["fingerprint"]
    assert formation.closest >= 2.2


@pytest.mark.parametrize("example", EXAMPLES["invalid"], ids=lambda e: e["why"])
def test_refuses_the_same_shapes_as_the_page(example: dict[str, Any]) -> None:
    with pytest.raises(ShapeError):
        parse_shape(example["shape"])


@pytest.mark.parametrize("text", ['{"name": "x", "parts": [', '{"name": "x", "parts": NaN}', "[Infinity]"])
def test_refuses_text_that_is_not_json(text: str) -> None:
    with pytest.raises(ShapeError, match=r"JSON|number"):
        read_shape(text)


def test_json_round_trip() -> None:
    for value in [e["shape"] for e in EXAMPLES["valid"]] + [json.loads(p.read_text()) for p in SHIPPED]:
        shape = parse_shape(value)
        assert parse_shape(shape.to_json()) == shape


def test_schema_for_model_servers() -> None:
    text = json.dumps(json_schema())
    # These are the parts of JSON schema that servers don't all support.
    assert not any(
        word in text for word in ('"oneOf"', '"discriminator"', '"prefixItems"', '"null"', '"default"')
    )
    assert '"from"' in text
