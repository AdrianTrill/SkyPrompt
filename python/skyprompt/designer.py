"""Lets the model design a shape for a prompt."""

import copy
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal

from skyprompt.core import form
from skyprompt.model import Answer, Message, Model
from skyprompt.shape import Shape, ShapeError, json_schema, parse_shape

HERE = Path(__file__).parent
INSTRUCTIONS = (HERE / "designer.md").read_text()
EXAMPLES = ("wolf", "table-fan", "swan", "delivery-van", "bat")
REPAIRS = 2

Request = Literal["fine", "sexual", "hateful"]


class RefusedError(Exception):
    """The prompt asks for something that the drones won't show."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


class DesignError(Exception):
    """The model didn't manage to write a usable shape."""


@dataclass
class Usage:
    """Everything a design has cost so far."""

    calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    seconds: float = 0.0

    def add(self, answer: Answer) -> None:
        self.calls += 1
        self.input_tokens += answer.input_tokens
        self.output_tokens += answer.output_tokens
        self.seconds += answer.seconds


@dataclass
class Design:
    shape: Shape
    plan: str
    usage: Usage = field(default_factory=Usage)
    repairs: int = 0  # how often the answer had to be corrected before it was a valid shape


def answer_schema() -> dict[str, Any]:
    """The format of the model's answer. Fields come in the order in which it should think."""
    schema = json_schema()
    order = ["kind", "name", "at", "from", "via", "to", "corners", "smooth", "size", "turn"]
    order += ["radius", "end_radius"]
    order += ["axis", "thickness", "arc", "color", "share", "mirror", "copies", "move"]
    for part in schema["$defs"].values():
        if "kind" in part.get("properties", {}):
            part["properties"] = {key: part["properties"][key] for key in order if key in part["properties"]}
            part["required"] = [key for key in part["properties"] if key in part["required"] or key == "name"]
    # A number that must be whole tempts models to round 0.5 down to 0, which isn't a turn at all.
    schema["$defs"]["Spin"]["properties"]["turns"] = {"enum": [1, -1, 2, -2, 3, -3, 4, -4]}
    parts = copy.deepcopy(schema["properties"]["parts"])
    parts.pop("minItems", None)  # a refused prompt has none
    return {
        "type": "object",
        "$defs": schema["$defs"],
        "properties": {
            "request": {"enum": ["fine", "sexual", "hateful"]},
            "plan": {"type": "string", "maxLength": 900},
            "name": {"type": "string", "minLength": 1, "maxLength": 80},
            "parts": parts,
        },
        "required": ["request", "plan", "name", "parts"],
        "additionalProperties": False,
    }


SCHEMA = answer_schema()


def _compact(text: str) -> str:
    return json.dumps(json.loads(text), ensure_ascii=False, separators=(",", ":"))


def conversation(prompt: str) -> list[Message]:
    messages: list[Message] = [{"role": "system", "content": INSTRUCTIONS}]
    for name in EXAMPLES:
        messages.append({"role": "user", "content": f"Design: a {name.replace('-', ' ')}"})
        messages.append(
            {"role": "assistant", "content": _compact((HERE / "examples" / f"{name}.json").read_text())}
        )
    messages.append({"role": "user", "content": f"Design: {prompt}"})
    return messages


def _forgive(parts: list[Any]) -> list[Any]:
    """An arc "from 270 to 90 degrees" is clear to a person, but the format wants 270 to 450."""
    for part in parts:
        arc = part.get("arc")
        if arc and len(arc) == 2 and arc[1] <= arc[0]:
            part["arc"] = [arc[0], arc[1] + 360]
    return parts


def read_answer(answer: Answer) -> tuple[Shape, str]:
    """The shape and the plan. Raises RefusedError, or a ShapeError that tells the model what to correct."""
    if not answer.complete:
        raise ShapeError("the answer was too long and got cut off, use fewer parts")
    try:
        data = json.loads(answer.text)
        request, plan = data["request"], data["plan"]
        value = {"name": data["name"], "parts": _forgive(data["parts"])}
    except (json.JSONDecodeError, KeyError, TypeError, AttributeError):
        raise ShapeError("the answer must be one JSON object with request, plan, name and parts") from None
    if request in ("sexual", "hateful"):
        raise RefusedError(request)
    shape = parse_shape(value)
    if form(shape) is None:
        raise ShapeError("2,000 lights don't fit, because all parts are extremely thin. Use thicker parts")
    return shape, str(plan)


def ask_for_shape(
    model: Model, messages: list[Message], usage: Usage, **options: Any
) -> tuple[Shape, str, int]:
    """Asks, and lets the model correct its answer if it isn't a valid shape."""
    messages = list(messages)
    problem = ""
    for repair in range(REPAIRS + 1):
        answer = model.ask(messages, schema=SCHEMA, **options)
        usage.add(answer)
        try:
            shape, plan = read_answer(answer)
            return shape, plan, repair
        except ShapeError as error:
            problem = str(error)
            messages.append({"role": "assistant", "content": answer.text[:20_000]})
            messages.append(
                {"role": "user", "content": f"That is not a valid shape: {problem}. Please correct it."}
            )
    raise DesignError(f"The model didn't write a valid shape: {problem}")


def design(model: Model, prompt: str, usage: Usage | None = None, **options: Any) -> Design:
    """Adds what it costs to `usage`."""
    usage = usage or Usage()
    shape, plan, repairs = ask_for_shape(model, conversation(prompt), usage, **options)
    return Design(shape, plan, usage, repairs)
