"""Shows the model its own shape and lets it fix what looks wrong.

A model that can read images sees a photo of the real page, up to three times. Any other model gets a
drawing in letters, but only once: more rounds made good shapes worse. Both get the measured facts.
"""

import json
from collections.abc import Iterator
from dataclasses import dataclass, field, replace
from typing import Any

from skyprompt.camera import Camera
from skyprompt.core import form
from skyprompt.designer import SCHEMA, Design, DesignError, Usage, conversation, design, read_answer
from skyprompt.model import Answer, Message, Model, picture
from skyprompt.shape import Shape, ShapeError
from skyprompt.sketch import drawing, facts

ROUNDS_WITH_PHOTOS, ROUNDS_WITH_DRAWINGS = 3, 1

QUESTIONS = """The audience was promised: {prompt}

Look at it as a critical stranger, not as its designer:
- `looks_like`: judging only by the outline and the colors, what would people take this for?
- `problems`: at most three things that keep people from recognizing it at once, the worst first. Typical
  ones: a wrong outline or view, key parts that are missing, hidden, tiny or floating, wrong proportions,
  parts that melt together.
- `verdict`: "good" if people would recognize it within a second and nothing is broken, otherwise "improve".

If it is "good", leave `parts` empty. If not, write the whole improved shape. Fix the problems and keep what
works, or start again if the view or the outline is wrong."""

SEEING = "This is a photo of your shape in the sky, as the audience sees it.\n\n"
READING = """This is your shape as the audience sees it, drawn in letters. Every letter is one of its parts,
and empty places are sky.

{drawing}

"""


@dataclass
class Version:
    """One state of a shape. The first one has no review."""

    shape: Shape
    cost: Usage  # of everything up to this version
    looks_like: str = ""  # what the model thought of the version before this one
    problems: list[str] = field(default_factory=list)


@dataclass
class Review:
    looks_like: str
    problems: list[str]
    good: bool


def review_schema() -> dict[str, Any]:
    properties = {
        "looks_like": {"type": "string", "maxLength": 200},
        "problems": {"type": "array", "items": {"type": "string", "maxLength": 250}, "maxItems": 3},
        "verdict": {"enum": ["good", "improve"]},
        **{key: value for key, value in SCHEMA["properties"].items() if key != "request"},
    }
    return {**SCHEMA, "properties": properties, "required": list(properties)}


REVIEW_SCHEMA = review_schema()


def question(prompt: str, shape: Shape, camera: Camera | None) -> Message:
    """What the model gets to see. With a camera it's a photo, otherwise a drawing in letters."""
    formation = form(shape)
    if formation is None:
        raise DesignError("The lights don't fit into this shape")
    measured = "\n".join(facts(shape, formation))
    questions = QUESTIONS.format(prompt=prompt)
    if camera is None:
        read = READING.format(drawing=drawing(shape, formation))
        return {"role": "user", "content": f"{read}{measured}\n\n{questions}"}
    see = {"type": "text", "text": f"{SEEING}{measured}\n\n{questions}"}
    return {"role": "user", "content": [picture(camera.photo(shape, plain=True)), see]}


def read_review(answer: Answer) -> tuple[Review, Shape | None]:
    try:
        data = json.loads(answer.text)
        review = Review(
            str(data["looks_like"]), [str(p) for p in data["problems"]], data["verdict"] == "good"
        )
    except (json.JSONDecodeError, KeyError, TypeError):
        raise ShapeError("the review is not the JSON object that was asked for") from None
    if review.good:
        return review, None
    shape, _ = read_answer(Answer(json.dumps({**data, "request": "fine"}), 0, 0, 0, answer.complete))
    return review, shape


def improve(
    model: Model, prompt: str, first: Design, camera: Camera | None, rounds: int | None = None, **options: Any
) -> Iterator[Version]:
    """Yields every better version as soon as it's there. Stops early when the model is happy, or when
    it fails to write a valid shape, because the version before is still fine. The model may think
    before it answers here: finding out what is wrong is harder than a first try."""
    shape = first.shape
    if rounds is None:
        rounds = ROUNDS_WITH_PHOTOS if camera else ROUNDS_WITH_DRAWINGS
    messages = conversation(prompt)
    for _ in range(rounds):
        own = {"request": "fine", "plan": first.plan, **shape.to_json()}
        messages = [*messages[: len(conversation(prompt))], {"role": "assistant", "content": json.dumps(own)}]
        messages.append(question(prompt, shape, camera))
        answer = model.ask(messages, schema=REVIEW_SCHEMA, **{**options, "thinking": True})
        first.usage.add(answer)
        try:
            review, better = read_review(answer)
        except ShapeError:
            return
        if better is None or better == shape:
            return
        shape = better
        yield Version(shape, replace(first.usage), review.looks_like, review.problems)


def versions(
    model: Model,
    prompt: str,
    camera: Camera | None,
    rounds: int | None = None,
    usage: Usage | None = None,
    **options: Any,
) -> Iterator[Version]:
    """Designs a prompt: the first try as soon as it's there, then every better version. In the end,
    `usage` also has what the looks cost that changed nothing."""
    first = design(model, prompt, usage, **options)
    yield Version(first.shape, replace(first.usage))
    yield from improve(model, prompt, first, camera, rounds, **options)
