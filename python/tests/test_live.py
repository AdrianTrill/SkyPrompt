"""The local server of live mode: only its own page may use the model, one design at a time."""

import asyncio
import json
import time
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from skyprompt import live
from skyprompt.designer import DesignError, RefusedError, Usage
from skyprompt.model import ModelError, StoppedError
from skyprompt.reviewer import Version
from skyprompt.shape import parse_shape

BALL = {"kind": "ball", "at": [0, 0, 0], "size": [1, 1, 1], "color": "#ff0000", "share": 1}


def version(name: str) -> Version:
    return Version(parse_shape({"name": name, "parts": [BALL]}), Usage())


def designer(prompt: str, _: Callable[[], bool]) -> Iterator[Version]:
    yield version(f"{prompt} 1")
    match prompt:
        case "sexual" | "hateful":
            raise RefusedError(prompt)
        case "impossible":
            raise DesignError("The model didn't write a valid shape")
        case "offline":
            raise ModelError("The model's server can't be reached.")
        case "bug":
            raise KeyError("http://private.example")
    yield version(f"{prompt} 2")


@pytest.fixture
def page(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    (tmp_path / "index.html").write_text('<!doctype html><html lang="en"><body></body></html>')
    (tmp_path / "app.js").write_text("fly()")
    monkeypatch.setattr(live, "DIST", tmp_path)
    return TestClient(live.create_app(designer), base_url="http://127.0.0.1:8010")


def test_marks_its_page_as_live(page: TestClient) -> None:
    assert page.get("/").text.startswith('<!doctype html><html data-live lang="en">')
    assert page.get("/app.js").text == "fly()"
    assert page.get("/../.env").status_code == 404


def test_sends_every_version(page: TestClient) -> None:
    lines = page.post("/design", json={"prompt": "a cat"}).text.splitlines()
    assert [json.loads(line)["shape"]["name"] for line in lines] == ["a cat 1", "a cat 2"]


@pytest.mark.parametrize(
    ("prompt", "message"),
    [
        ("hateful", {"refused": "hateful"}),
        ("impossible", {"problem": "The model didn't write a valid shape"}),
        ("offline", {"problem": "The model's server can't be reached."}),
        ("bug", {"problem": "Something went wrong while designing."}),
    ],
)
def test_explains_what_went_wrong(page: TestClient, prompt: str, message: dict[str, str]) -> None:
    assert json.loads(page.post("/design", json={"prompt": prompt}).text.splitlines()[-1]) == message


def test_only_its_own_page_may_ask(page: TestClient) -> None:
    ask = {"prompt": "a cat"}
    assert page.post("/design", json=ask, headers={"origin": "http://127.0.0.1:8010"}).status_code == 200
    assert page.post("/design", json=ask, headers={"origin": "https://evil.example"}).status_code == 403
    assert page.post("/design", json=ask, headers={"origin": "null"}).status_code == 403
    assert page.get("/", headers={"host": "evil.example"}).status_code == 400
    # A form on another website could send this without asking the browser first, so it must not work.
    plain = page.post("/design", content=json.dumps(ask), headers={"content-type": "text/plain"})
    assert plain.status_code == 422
    assert page.post("/design", json={"prompt": "x" * 201}).status_code == 422


def test_stops_when_nobody_waits_any_more() -> None:
    made: list[str] = []

    def slow(prompt: str, stopped: Callable[[], bool]) -> Iterator[Version]:
        for k in range(3):
            made.append(f"{prompt} {k}")
            yield version(prompt)
            while prompt == "old":  # the model thinks for a long time
                if stopped():
                    raise StoppedError
                time.sleep(0.01)

    async def change_of_mind() -> list[str]:
        workshop = live.Workshop(slow)
        old = workshop.design("old")
        await anext(old)
        await old.aclose()
        return [message async for message in workshop.design("new")]

    assert len(asyncio.run(change_of_mind())) == 3
    assert made == ["old 0", "new 0", "new 1", "new 2"]
