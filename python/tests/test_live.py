"""The local server of live mode: only its own page may use the model, one design at a time."""

import asyncio
import json
import threading
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from skyprompt import live
from skyprompt.designer import DesignError, RefusedError
from skyprompt.model import ModelError, StoppedError


def designer(wish: live.Wish, _: Callable[[], bool]) -> Iterator[dict[str, Any]]:
    prompt = wish.prompt
    yield {"shape": f"{prompt} 1"}
    match prompt:
        case "sexual" | "hateful":
            raise RefusedError(prompt)
        case "impossible":
            raise DesignError("The model didn't write a valid shape")
        case "offline":
            raise ModelError("The model's server can't be reached.")
        case "bug":
            raise KeyError("http://private.example")
    yield {"shape": f"{prompt} 2"}


@pytest.fixture
def page(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    (tmp_path / "index.html").write_text('<!doctype html><html lang="en"><body></body></html>')
    (tmp_path / "app.js").write_text("fly()")
    (tmp_path / "gallery").mkdir()
    (tmp_path / "gallery" / "index.html").write_text("<html>gallery</html>")
    monkeypatch.setattr(live, "SITE", tmp_path)
    return TestClient(live.create_app(designer), base_url="http://127.0.0.1:8010")


def test_marks_its_page_as_live(page: TestClient) -> None:
    assert page.get("/").text.startswith('<!doctype html><html data-live lang="en">')
    assert page.get("/gallery/").text == "<html data-live>gallery</html>"
    assert page.head("/gallery/").status_code == 200
    assert page.get("/app.js").text == "fly()"
    assert page.get("/nothing/").status_code == 404
    assert page.get("/../.env").status_code == 404


def test_sends_every_version(page: TestClient) -> None:
    lines = page.post("/design", json={"prompt": "a cat"}).text.splitlines()
    assert [json.loads(line)["shape"] for line in lines] == ["a cat 1", "a cat 2"]


def test_hands_the_small_model_to_the_page(tmp_path: Path, page: TestClient) -> None:
    model = tmp_path / "weights"
    model.mkdir()
    (model / "model.wasm").write_text("compute()")
    own = TestClient(live.create_app(model=model), base_url="http://127.0.0.1:8010")
    assert own.get("/").text.startswith('<!doctype html><html data-model="/model" lang="en">')
    assert own.get("/model/resolve/main/model.wasm").text == "compute()"
    assert own.post("/design", json={"prompt": "a cat"}).status_code == 405  # nobody here to ask
    assert page.get("/model/resolve/main/model.wasm").status_code == 404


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

    def slow(wish: live.Wish, stopped: Callable[[], bool]) -> Iterator[dict[str, Any]]:
        prompt = wish.prompt
        for k in range(3):
            made.append(f"{prompt} {k}")
            yield {"shape": prompt}
            while prompt == "old":  # the model thinks for a long time
                if stopped():
                    raise StoppedError
                time.sleep(0.01)

    async def change_of_mind() -> list[str]:
        workshop = live.Workshop(slow)
        old = workshop.design(live.Wish(prompt="old"))
        await anext(old)
        await old.aclose()
        return [message async for message in workshop.design(live.Wish(prompt="new"))]

    assert len(asyncio.run(change_of_mind())) == 3
    assert made == ["old 0", "new 0", "new 1", "new 2"]


def test_designs_in_one_thread(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # Playwright's browser only works in the thread that opened it.
    monkeypatch.setattr(live, "SITE", tmp_path)
    threads: list[int] = []

    def design(_: live.Wish, __: Callable[[], bool]) -> Iterator[dict[str, Any]]:
        threads.append(threading.get_ident())
        yield {"shape": {}}

    client = TestClient(live.create_app(design), base_url="http://127.0.0.1:8010")
    for _ in range(3):
        client.post("/design", json={"prompt": "a cat"})
    assert len(threads) == 3
    assert len(set(threads)) == 1
    assert threads[0] != threading.get_ident()
