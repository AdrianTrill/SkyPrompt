"""The evaluation stays fair: the right prompts, and answers that were fixed in advance."""

import re

import choices

# The answers for the first prompt, as they were before any shape existed.
PINNED = ["f015", "f063", "f001", "f043", "f005", "f037", "f002", "f051", "f068", "f041"]


def plain(text: str) -> str:
    return re.sub(r"^(a|an|the) ", "", text.lower())


def test_prompt_sets() -> None:
    dev, final = choices.load("dev"), choices.load("final")
    assert len(dev) == 20
    assert len(final) == 100
    assert sum(p["kind"] == "odd" for p in final) == 30
    assert not {plain(p["text"]) for p in dev} & {plain(p["text"]) for p in final}


def test_ten_answers_of_the_same_kind() -> None:
    final = choices.load("final")
    kind = {p["id"]: p["kind"] for p in final}
    for prompt in final:
        ten = choices.choices(final, prompt["id"])
        assert len(set(ten)) == 10
        assert prompt["id"] in ten
        assert {kind[i] for i in ten} == {prompt["kind"]}


def test_answers_never_change() -> None:
    final = choices.load("final")
    assert choices.choices(final, "f001") == PINNED
    places = [choices.choices(final, p["id"]).index(p["id"]) for p in final]
    assert all(places.count(place) < 25 for place in range(10)), "the right answer must not favour a place"
