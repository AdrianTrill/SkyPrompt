"""Designing and improving shapes, with a stand-in for the language model."""

import json
import re
from typing import Any

import pytest
from conftest import FakeServer
from skyprompt.core import form
from skyprompt.designer import (
    EXAMPLES,
    HERE,
    SCHEMA,
    DesignError,
    RefusedError,
    Usage,
    design,
    read_answer,
)
from skyprompt.model import Answer, Model
from skyprompt.reviewer import REVIEW_SCHEMA, versions
from skyprompt.shape import parse_shape
from skyprompt.sketch import drawing, facts

BALL = {"kind": "ball", "name": "body", "at": [-2, 0, 0], "size": [2, 2, 2], "color": "#ff0000", "share": 50}
BOX = {"kind": "box", "name": "door", "at": [2, 0, 0], "size": [2, 2, 2], "color": "#00ff00", "share": 50}


class FakeCamera:
    def photo(self, _: object, *, plain: bool) -> bytes:
        return b"PNG" if plain else b""


def shape(*parts: dict[str, Any], name: str = "test", request: str = "fine") -> dict[str, Any]:
    return {"request": request, "plan": "a plan", "name": name, "parts": list(parts)}


def review(verdict: str, *parts: dict[str, Any], name: str = "better") -> dict[str, Any]:
    seen = {"looks_like": "a ball", "problems": ["no door"], "verdict": verdict}
    return {**seen, "plan": "", "name": name, "parts": list(parts)}


def test_a_design_with_its_costs(server: FakeServer, model: Model) -> None:
    server.answers = [shape(BALL)]
    made = design(model, "a red ball")
    assert (made.shape.name, made.repairs) == ("test", 0)
    assert (made.usage.calls, made.usage.input_tokens, made.usage.output_tokens) == (1, 100, 10)
    sent = server.requests[0]["messages"]
    assert sent[-1]["content"] == "Design: a red ball"
    assert [m["role"] for m in sent] == ["system", *["user", "assistant"] * len(EXAMPLES), "user"]


def test_the_model_corrects_its_mistakes(server: FakeServer, model: Model) -> None:
    server.answers = [shape({**BALL, "size": [2, 2, 900]}), "not JSON", shape(BALL)]
    made = design(model, "a ball")
    assert (made.repairs, made.usage.calls) == (2, 3)
    assert "size" in server.words(1) and "less than or equal to 200" in server.words(1)
    assert "one JSON object" in server.words(2)


def test_the_server_knows_every_limit() -> None:
    copies, swing = SCHEMA["$defs"]["Copies"]["properties"], SCHEMA["$defs"]["Swing"]["properties"]
    assert copies["count"] == {"type": "integer", "minimum": 1, "maximum": 48}
    assert swing["times"] == {"type": "integer", "minimum": 1, "maximum": 8}
    assert not re.search(r'"(ge|le|gt|lt|title|default)":', json.dumps([SCHEMA, REVIEW_SCHEMA]))


def test_understands_an_arc_that_goes_past_the_top(server: FakeServer, model: Model) -> None:
    handle = {"kind": "ring", "at": [0, 0, 0], "axis": [0, 0, 1], "radius": 1, "thickness": 0.2}
    server.answers = [shape({**handle, "arc": [270, 90], "color": "#ff0000", "share": 1})]
    made = design(model, "a handle").shape.to_json()["parts"][0]
    assert made["arc"] == [270, 450]


def test_gives_up_after_two_corrections(server: FakeServer, model: Model) -> None:
    server.answers = [shape()] * 3
    with pytest.raises(DesignError, match="parts"):
        design(model, "a ball")


def test_a_cut_off_answer_is_not_used(server: FakeServer, model: Model) -> None:
    server.answers, server.finish_reason = [shape(BALL)] * 3, "length"
    with pytest.raises(DesignError, match="too long"):
        design(model, "a ball")


@pytest.mark.parametrize("reason", ["sexual", "hateful"])
def test_refuses(server: FakeServer, model: Model, reason: str) -> None:
    server.answers = [shape(BALL, request=reason)]  # even if the model designs something anyway
    with pytest.raises(RefusedError) as error:
        design(model, "something bad")
    assert error.value.reason == reason
    assert len(server.requests) == 1


def test_a_shape_without_room_is_corrected(server: FakeServer, model: Model) -> None:
    # Thin tubes get thicker by themselves, but a cone without a base has no room at all.
    needle = {"kind": "cone", "from": [0, 0, 0], "to": [1, 0, 0], "radius": 0, "color": "#ff0000", "share": 1}
    server.answers = [shape(needle), shape(BALL)]
    assert design(model, "a needle").repairs == 1
    assert "thicker" in server.words()


@pytest.mark.parametrize("name", EXAMPLES)
def test_worked_examples_are_right(name: str) -> None:
    text = (HERE / "examples" / f"{name}.json").read_text()
    made, plan = read_answer(Answer(text, 0, 0, 0, True))
    formation = form(made)
    assert formation is not None and plan
    floating = [fact for fact in facts(made, formation) if "Not connected" in fact]
    assert floating == (["Not connected to the rest: blades, hub."] if name == "table-fan" else [])
    assert all((formation.part_of == i).sum() > 5 for i in range(len(made.parts)))


def test_improves_until_the_model_is_happy(server: FakeServer, model: Model) -> None:
    server.answers = [shape(BALL), review("improve", BALL, BOX), review("good")]
    usage = Usage()
    made = list(versions(model, "a house", None, rounds=3, usage=usage))
    assert [v.shape.name for v in made] == ["test", "better"]
    assert (made[1].looks_like, made[1].problems, made[1].cost.calls) == ("a ball", ["no door"], 2)
    assert "AAAA" in server.words(1) and "a house" in server.words(1)
    assert usage.calls == 3, "the last look counts too, although it changed nothing"
    assert "door" in server.words(2), "it reviews the newest version"


@pytest.mark.parametrize(
    "answer",
    [
        "not JSON",
        review("improve"),
        review("improve", BALL, name="test"),
        review("improve", {**BALL, "share": -1}),
    ],
)
def test_keeps_the_last_good_version(server: FakeServer, model: Model, answer: str | dict[str, Any]) -> None:
    server.answers = [shape(BALL), answer]
    assert [v.shape.name for v in versions(model, "a ball", None, rounds=3)] == ["test"]


@pytest.mark.parametrize(("camera", "rounds"), [(None, 1), (FakeCamera(), 3)])
def test_only_a_model_that_sees_gets_three_rounds(
    server: FakeServer, model: Model, camera: Any, rounds: int
) -> None:
    server.answers = [shape(BALL), *[review("improve", BOX, name=f"version {k}") for k in range(4)]]
    assert len(list(versions(model, "a box", camera))) == 1 + rounds
    thinking = [r["chat_template_kwargs"]["thinking"] for r in server.requests]
    assert thinking == [False] + [True] * rounds


def test_stops_after_all_rounds(server: FakeServer, model: Model) -> None:
    server.answers = [shape(BALL), review("improve", BALL, BOX), review("improve", BOX)]
    assert len(list(versions(model, "a house", None, rounds=2))) == 3
    assert not server.answers


def test_a_model_that_sees_gets_a_photo(server: FakeServer, model: Model) -> None:
    camera: Any = FakeCamera()
    server.answers = [shape(BALL), review("good")]
    list(versions(model, "a ball", camera))
    assert "data:image/png;base64,UE5H" in server.words() and "AAAA" not in server.words()


def test_the_drawing_shows_what_is_where() -> None:
    house = parse_shape({"name": "test", "parts": [BALL, BOX]})
    formation = form(house)
    assert formation is not None
    rows = [row for row in drawing(house, formation).splitlines() if "A" in row and "B" in row]
    assert rows and all(row.rindex("A") < row.index("B") for row in rows)
    assert " " in rows[0].strip(), "there is a gap between them"
    assert facts(house, formation)[-1] == "Not connected to the rest: door."


def test_draws_the_largest_and_the_flattest_shape() -> None:
    balls = [{**BALL, "name": f"ball {k}", "at": [k % 8 * 3, k // 8 * 3, 0]} for k in range(64)]
    lying = {"kind": "panel", "corners": [[0, 0, 0], [4, 0, 0], [0, 0, 4]], "color": "#00ff00", "share": 1}
    for parts, says in ((balls, "ball 63"), ([lying], "flat like a line")):
        made = parse_shape({"name": "test", "parts": parts})
        formation = form(made)
        assert formation is not None and drawing(made, formation)
        assert any(says in fact for fact in facts(made, formation))


def test_facts_find_hidden_parts() -> None:
    inside = {**BOX, "at": [-2, 0, 0], "size": [0.5, 0.5, 0.5]}
    formation = form(hidden := parse_shape({"name": "test", "parts": [BALL, inside]}))
    assert formation is not None
    assert "door: no lights at all" in facts(hidden, formation)[2]
