"""Long jobs can stop at any time and continue later."""

import json
import sys
from pathlib import Path
from typing import Any

import pytest
from conftest import FakeServer
from skyprompt import batch
from skyprompt.model import ModelError
from skyprompt.settings import Settings

BALL = {"kind": "ball", "at": [0, 0, 0], "size": [1, 1, 1], "color": "#ff0000", "share": 1}
GOOD = {"looks_like": "a ball", "problems": [], "verdict": "good", "plan": "", "name": "x", "parts": []}
CANNOT_SEE = "no"


def shape(name: str, request: str = "fine") -> dict[str, Any]:
    return {"request": request, "plan": "", "name": name, "parts": [BALL]}


def test_continues_where_it_stopped(
    server: FakeServer, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    prompts = [{"id": f"p{k}", "text": f"ball {k}"} for k in range(1, 5)]
    (tmp_path / "prompts.json").write_text(json.dumps({"prompts": prompts}))
    monkeypatch.setattr(batch, "load_settings", lambda: Settings("fake", server.address))
    monkeypatch.setattr(sys, "argv", ["batch", str(tmp_path / "prompts.json"), str(tmp_path / "made")])

    server.answers = [CANNOT_SEE, shape("one"), GOOD, shape("two", "hateful"), (401, "wrong key")]
    with pytest.raises(SystemExit, match=r"LLM_API_KEY.*continue"):
        batch.main()
    assert sorted(p.name for p in (tmp_path / "made").iterdir()) == ["p1.json", "p2.json"]

    server.answers = [CANNOT_SEE, shape("three"), GOOD, shape("four"), GOOD]
    batch.main()
    assert not server.answers
    made = [json.loads((tmp_path / "made" / f"p{k}.json").read_text()) for k in range(1, 5)]
    assert [m["result"] for m in made] == ["made", "refused as hateful", "made", "made"]
    assert [v["shape"]["name"] for m in made for v in m["versions"]] == ["one", "three", "four"]
    assert made[0]["versions"][0]["cost"]["output_tokens"] == 10
    assert made[0]["cost"]["output_tokens"] == 20
    assert server.address not in json.dumps(made)


def test_waits_only_for_what_can_pass(monkeypatch: pytest.MonkeyPatch) -> None:
    pauses: list[float] = []
    monkeypatch.setattr("time.sleep", pauses.append)
    errors = [ModelError("busy", temporary=True), ModelError("offline", temporary=True)]

    def work() -> str:
        if errors:
            raise errors.pop(0)
        return "done"

    assert batch.patiently(work) == "done"
    assert pauses == [20, 60]
    errors = [ModelError("wrong key")]
    with pytest.raises(ModelError, match="wrong key"):
        batch.patiently(work)
    assert pauses == [20, 60]
