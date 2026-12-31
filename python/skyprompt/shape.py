"""The shape format, with the same strict limits as the page (web/src/shape.ts).

A shape is a short list of parts. It is data, never code. Both sides are tested against
tests/shapes.json, and the C++ core checks all numbers once more.
"""

import json
import math
from typing import Annotated, Any, Literal, Self

import numpy as np
from numpy.typing import NDArray
from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    ValidationError,
    model_validator,
)

MAX_ENTRIES, MAX_PARTS = 64, 128
PART_FLOATS = 128


class ShapeError(ValueError):
    """Says in one line what is wrong with a shape."""


def _not_zero(vector: list[float]) -> list[float]:
    if math.hypot(*vector) < 1e-3:
        raise ValueError("must not be zero")
    return vector


def _whole(value: Any) -> Any:
    """JSON doesn't tell 2.0 from 2, and neither does the page."""
    return int(value) if isinstance(value, float) and value.is_integer() else value


Coordinate = Annotated[float, Field(ge=-100, le=100)]
Point = Annotated[list[Coordinate], Field(min_length=3, max_length=3)]
Direction = Annotated[Point, AfterValidator(_not_zero)]
Size = Annotated[float, Field(ge=0, le=200)]
Extent = Annotated[float, Field(ge=1e-3, le=200)]
Degrees = Annotated[float, Field(ge=-360, le=360)]
# The limits have to come first, or they'd be missing in the JSON schema.
Times = Annotated[int, Field(ge=1, le=8), BeforeValidator(_whole)]
Start = Annotated[float, Field(ge=0, le=1)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True, allow_inf_nan=False)

    @model_validator(mode="before")
    @classmethod
    def _no_null(cls, data: Any) -> Any:
        if isinstance(data, dict) and (empty := [key for key, value in data.items() if value is None]):
            raise ValueError(f"{empty[0]} must be left out instead of null")
        return data


class Spin(Strict):
    type: Literal["spin"]
    axis: Direction
    pivot: Point | None = None
    turns: Annotated[int, Field(ge=-8, le=8), BeforeValidator(_whole)]

    @model_validator(mode="after")
    def _turns(self) -> Self:
        if self.turns == 0:
            raise ValueError("turns must not be 0")
        return self


class Swing(Strict):
    type: Literal["swing"]
    axis: Direction
    pivot: Point | None = None
    angle: Annotated[float, Field(ge=-180, le=180)]
    times: Times = 1
    start: Start = 0


class Slide(Strict):
    type: Literal["slide"]
    axis: Direction
    distance: Coordinate
    times: Times = 1
    start: Start = 0


class Pulse(Strict):
    type: Literal["pulse"]
    pivot: Point | None = None
    growth: Annotated[float, Field(ge=0, le=1)]
    times: Times = 1
    start: Start = 0


Move = Annotated[Spin | Swing | Slide | Pulse, Field(discriminator="type")]


class Copies(Strict):
    count: Annotated[int, Field(ge=1, le=48), BeforeValidator(_whole)]
    axis: Direction | None = None
    center: Point | None = None
    angle: Degrees | None = None
    step: Point | None = None


class Common(Strict):
    name: Annotated[str, Field(min_length=1, max_length=60)] | None = None
    color: Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]
    share: Annotated[float, Field(ge=0.01, le=100)]
    move: Move | None = None
    copies: Copies | None = None
    mirror: Literal["x", "y", "z"] | None = None

    @property
    def count(self) -> int:
        """How many parts this entry stands for."""
        return (self.copies.count if self.copies else 1) * (2 if self.mirror else 1)


class Solid(Common):
    at: Point
    size: Annotated[list[Extent], Field(min_length=3, max_length=3)]
    turn: Annotated[list[Degrees], Field(min_length=3, max_length=3)] | None = None


class Ball(Solid):
    kind: Literal["ball"]


class Box(Solid):
    kind: Literal["box"]


class Line(Common):
    from_: Annotated[Point, Field(alias="from")]
    via: Annotated[list[Point], Field(max_length=10)] | None = None
    to: Point
    radius: Size

    @property
    def points(self) -> list[list[float]]:
        return [self.from_, *(self.via or []), self.to]

    @model_validator(mode="after")
    def _length(self) -> Self:
        for a, b in zip(self.points, self.points[1:], strict=False):
            if math.dist(a, b) < 2e-3:
                raise ValueError("has two points in the same place")
        return self


class Tube(Line):
    kind: Literal["tube"]
    end_radius: Size | None = None


class Cone(Line):
    kind: Literal["cone"]


class Ring(Common):
    kind: Literal["ring"]
    at: Point
    axis: Direction
    radius: Extent
    thickness: Size
    arc: (
        Annotated[list[Annotated[float, Field(ge=-360, le=720)]], Field(min_length=2, max_length=2)] | None
    ) = None

    @model_validator(mode="after")
    def _sizes(self) -> Self:
        if self.thickness > self.radius:
            raise ValueError("thickness must not exceed the radius")
        if self.arc and not (1 <= self.arc[1] - self.arc[0] <= 360 and self.arc[0] <= 360):
            raise ValueError("arc must span 1 to 360 degrees")
        return self


class Panel(Common):
    kind: Literal["panel"]
    corners: Annotated[list[Point], Field(min_length=3, max_length=32)]
    smooth: bool = False  # draws a curve through the corners


Part = Annotated[Ball | Box | Tube | Cone | Ring | Panel, Field(discriminator="kind")]
KINDS = ("ball", "box", "tube", "cone", "ring", "panel")


class Shape(Strict):
    name: Annotated[str, Field(min_length=1, max_length=80)]
    parts: Annotated[list[Part], Field(min_length=1, max_length=MAX_ENTRIES)]

    @model_validator(mode="after")
    def _total(self) -> Self:
        if sum(part.count for part in self.parts) > MAX_PARTS:
            raise ValueError(f"has more than {MAX_PARTS} parts, counting mirrored ones and copies")
        return self

    def to_json(self) -> dict[str, Any]:
        """The shape as the page wants it, without empty fields."""
        data: dict[str, Any] = self.model_dump(
            mode="json", by_alias=True, exclude_none=True, exclude_defaults=True
        )
        return data


def parse_shape(value: object) -> Shape:
    """Checks a shape. Raises a ShapeError with the first problems in words that a model can act on."""
    try:
        return Shape.model_validate(value)
    except ValidationError as error:
        problems = []
        for detail in error.errors(include_url=False)[:4]:
            # Leave out the names that Pydantic adds for each kind of part.
            place = [str(x) for x in detail["loc"] if x not in (*KINDS, "spin", "swing", "slide", "pulse")]
            problems.append(f"{'.'.join(place) or 'shape'}: {detail['msg'].removeprefix('Value error, ')}")
        raise ShapeError("; ".join(problems)) from None


def _encode_move(move: Spin | Swing | Slide | Pulse | None, middle: list[float]) -> list[float]:
    match move:
        case None:
            return [0, 0, 1, 0, 0, 0, 0, 0, 0, 0]
        case Spin():
            return [1, *move.axis, *(move.pivot or middle), math.copysign(1, move.turns), abs(move.turns), 0]
        case Swing():
            return [2, *move.axis, *(move.pivot or middle), move.angle / 360, move.times, move.start]
        case Slide():
            return [3, *move.axis, *middle, move.distance, move.times, move.start]
        case Pulse():
            return [4, 0, 1, 0, *(move.pivot or middle), move.growth, move.times, move.start]


def _average(points: list[list[float]]) -> list[float]:
    total = [0.0, 0.0, 0.0]
    for point in points:  # sum() corrects rounding errors, but the page doesn't
        total = [a + b for a, b in zip(total, point, strict=True)]
    return [value / len(points) for value in total]


def encode_shape(shape: Shape) -> NDArray[np.float32]:
    """One row of numbers per entry, in the order that read_parts() in core/src/shape.cpp expects."""
    out = np.zeros((len(shape.parts), PART_FLOATS), np.float32)
    for row, part in zip(out, shape.parts, strict=True):
        points = 0
        match part:
            case Ball() | Box():
                middle, body = part.at, [*part.at, *part.size, *(part.turn or [0, 0, 0])]
            case Tube() | Cone():
                end = (
                    0.0
                    if isinstance(part, Cone)
                    else part.radius
                    if part.end_radius is None
                    else part.end_radius
                )
                middle, points = _average(part.points), len(part.points)
                body = [part.radius, end, *(v for p in part.points for v in p)]
            case Ring():
                middle, body = (
                    part.at,
                    [*part.at, *part.axis, part.radius, part.thickness, *(part.arc or [0, 360])],
                )
            case Panel():
                middle, points = _average(part.corners), len(part.corners)
                body = [float(part.smooth), *(v for p in part.corners for v in p)]
        rgb = [int(part.color[k : k + 2], 16) / 255 for k in (1, 3, 5)]
        c = part.copies or Copies(count=1)
        more = [" xyz".index(part.mirror or " "), c.count, *(c.axis or [0, 0, 1]), *(c.center or [0, 0, 0])]
        more += [c.angle or 0, *(c.step or [0, 0, 0])]
        head = [KINDS.index(part.kind), part.share, *rgb, *_encode_move(part.move, middle), *more, points]
        row[: len(head) + len(body)] = [*head, *body]
    return out


def json_schema() -> dict[str, Any]:
    """The format as a JSON schema that a model server can force the answer into."""

    def simplify(node: Any) -> Any:
        if isinstance(node, list):
            return [simplify(item) for item in node]
        if not isinstance(node, dict):
            return node
        # Optional fields are simply left out, so "or null" isn't needed.
        options = [option for option in node.get("anyOf", []) if option != {"type": "null"}]
        if len(options) == 1:
            return simplify({**{k: v for k, v in node.items() if k != "anyOf"}, **options[0]})
        skipped = ("title", "default", "discriminator", "description")
        out = {("anyOf" if k == "oneOf" else k): simplify(v) for k, v in node.items() if k not in skipped}
        if "properties" in node:
            out["properties"] = {k: simplify(v) for k, v in node["properties"].items()}
        return out

    schema: dict[str, Any] = simplify(Shape.model_json_schema(by_alias=True))
    return schema


def read_shape(text: str) -> Shape:
    """Reads JSON text. Unlike Python's own reader it refuses NaN and Infinity."""

    def refuse(name: str) -> float:
        raise ShapeError(f"{name} is not a number")

    try:
        return parse_shape(json.loads(text, parse_constant=refuse))
    except json.JSONDecodeError as error:
        raise ShapeError(f"this is not valid JSON: {error.msg} at character {error.pos}") from None
