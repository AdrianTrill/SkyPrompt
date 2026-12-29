"""The model's address and key stay private, whatever goes wrong."""

from pathlib import Path

import pytest
from conftest import FakeServer
from skyprompt.model import Model, ModelError, StoppedError
from skyprompt.settings import Settings, SettingsError, load_settings

HELLO = [{"role": "user", "content": "Hello"}]


def test_an_answer_with_its_costs(server: FakeServer, model: Model) -> None:
    server.answers = ["Hi"]
    answer = model.ask(HELLO, schema={"type": "object"}, seed=5)
    assert (answer.text, answer.input_tokens, answer.output_tokens, answer.complete) == ("Hi", 100, 10, True)
    sent = server.requests[0]
    assert (sent["model"], sent["seed"], sent["response_format"]["type"]) == ("fake", 5, "json_schema")
    assert Settings("m", "", input_price=2, output_price=3).cost(1_000_000, 2_000_000) == 8


@pytest.mark.parametrize(
    ("status", "says"),
    [
        (401, "LLM_API_KEY"),
        (403, "LLM_API_KEY"),
        (429, "busy"),
        (400, "too many"),
        (500, "problem right now"),
    ],
)
def test_errors_hide_the_address_and_the_key(
    server: FakeServer, model: Model, status: int, says: str
) -> None:
    host = server.address.split("/")[2]
    server.answers = [
        (status, f"too many words for {server.address}, {host.upper()} or 127.0.0.1, secret-key")
    ]
    with pytest.raises(ModelError) as error:
        model.ask(HELLO)
    assert says in str(error.value)
    assert error.value.temporary == (status in (429, 500))
    assert error.value.__cause__ is None and error.value.__suppress_context__
    for private in (host, "127.0.0.1", "private/v1", "secret-key"):
        assert private not in str(error.value)


@pytest.mark.parametrize("hangs_up", [False, True])
def test_asks_again_when_an_answer_breaks_off(server: FakeServer, model: Model, hangs_up: bool) -> None:
    server.hangs_up = hangs_up
    server.answers = [(200, "x" * 900), "Hi"]
    assert model.ask(HELLO, seed=5).text == "Hi"
    assert [r["seed"] for r in server.requests] == [5, 1005]
    server.answers = [(200, "x" * 900)] * 3
    with pytest.raises(ModelError, match="problem right now") as error:
        model.ask(HELLO)
    assert error.value.temporary and "127.0.0.1" not in str(error.value)


def test_hides_private_words(server: FakeServer) -> None:
    server.answers = [(400, "Zeus can't do that")]
    settings = Settings("fake", server.address, private_words=("zeus",))
    with Model(settings, retries=0) as model, pytest.raises(ModelError, match="can't do that") as error:
        model.ask(HELLO)
    assert "zeus" not in str(error.value).lower()


def test_a_mistyped_address_is_not_printed() -> None:
    with pytest.raises(ModelError, match="LLM_BASE_URL") as error:
        Model(Settings("fake", "http://10.1.2.300:8000/v1"))
    assert "10.1.2" not in str(error.value) and error.value.__suppress_context__


def test_a_server_that_is_gone() -> None:
    with (
        Model(Settings(model="fake", base_url="http://localhost:9/v1"), retries=0) as model,
        pytest.raises(ModelError, match="VPN") as error,
    ):
        model.ask(HELLO)
    assert "localhost" not in str(error.value)


def test_hangs_up_when_nobody_waits(server: FakeServer, model: Model) -> None:
    server.answers = ["x" * 50_000, "Hi"]
    server.pause.clear()
    with pytest.raises(StoppedError):
        model.ask(HELLO, stopped=lambda: server.sent > 0)
    server.pause.set()
    assert model.ask(HELLO).text == "Hi"
    assert server.sent < 90, "it must not wait for the rest"


def test_finds_out_whether_the_model_can_see(server: FakeServer, model: Model) -> None:
    server.answers = ["Red."]
    assert model.sees()
    assert model.sees(), "asks only once"
    assert "data:image/png;base64," in server.words()


@pytest.mark.parametrize(
    "answer", ["I can't see any picture", "No image was shared.", (400, "multimodal input is not supported")]
)
def test_a_model_that_cannot_see(server: FakeServer, model: Model, answer: str | tuple[int, str]) -> None:
    server.answers = [answer]
    assert not model.sees()


def test_settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("LLM_BASE_URL", "LLM_MODEL", "LLM_API_KEY", "LLM_INPUT_PRICE", "LLM_OUTPUT_PRICE"):
        monkeypatch.delenv(name, raising=False)
    path = tmp_path / ".env"
    with pytest.raises(SettingsError, match=r"\.env\.example"):
        load_settings(path)
    path.write_text(
        "# mine\nLLM_BASE_URL=http://hidden.example/v1/\nLLM_MODEL='m'\nLLM_API_KEY=\nLLM_INPUT_PRICE=0.5\n"
    )
    monkeypatch.setenv("LLM_API_KEY", "from-outside")
    settings = load_settings(path)
    assert (settings.base_url, settings.model, settings.api_key) == (
        "http://hidden.example/v1",
        "m",
        "from-outside",
    )
    assert settings.input_price == 0.5 and settings.output_price == 0
    assert "hidden" not in repr(settings) and "from-outside" not in repr(settings)
