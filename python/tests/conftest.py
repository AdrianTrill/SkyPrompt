"""A small stand-in for a language model's server, so that no test needs a real one."""

import contextlib
import json
import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import pytest
from skyprompt.model import Model
from skyprompt.settings import Settings


class FakeServer:
    """Gives its prepared answers one after the other: a text, a JSON value, or an HTTP status with an error
    message. With status 200 it gives up after the first piece of a text."""

    def __init__(self) -> None:
        self.answers: list[str | dict[str, Any] | tuple[int, str]] = []
        self.requests: list[dict[str, Any]] = []
        self.finish_reason = "stop"
        self.hangs_up = False  # instead of an error message in the middle of an answer
        self.sent = 0  # pieces of answers
        self.pause = threading.Event()  # clear it to hold an answer back after every piece
        self.pause.set()
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: Any) -> None:
                pass

            def do_POST(self) -> None:
                fake.requests.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                answer = fake.answers.pop(0)
                body: dict[str, Any]
                if isinstance(answer, tuple) and answer[0] == 200:
                    return self.stream(answer[1], breaks_off=True)
                if isinstance(answer, tuple):
                    status, body = answer[0], {"error": {"message": answer[1]}}
                else:
                    text = answer if isinstance(answer, str) else json.dumps(answer)
                    return self.stream(text)
                data = json.dumps(body).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def stream(self, text: str, breaks_off: bool = False) -> None:
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.end_headers()
                pieces = [text[i : i + 500] for i in range(0, len(text), 500)]
                usage = {"prompt_tokens": 100, "completion_tokens": 10, "total_tokens": 110}
                choices: list[dict[str, Any]] = [
                    {"delta": {"content": p}, "finish_reason": None} for p in pieces
                ]
                choices.append({"delta": {}, "finish_reason": fake.finish_reason})
                with contextlib.suppress(BrokenPipeError, ConnectionResetError):
                    for choice in choices:
                        self.send({"choices": [{"index": 0, **choice}]})
                        fake.sent += 1
                        fake.pause.wait(5)
                        if breaks_off and fake.hangs_up:
                            return
                        if breaks_off:
                            return self.send(
                                {"error": {"message": f"Internal server error at {fake.address}"}}
                            )
                    self.send({"choices": [], "usage": usage})
                    self.wfile.write(b"data: [DONE]\n\n")

            def send(self, value: dict[str, Any]) -> None:
                chunk = {"id": "1", "object": "chat.completion.chunk", "created": 0, "model": "fake", **value}
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
                self.wfile.flush()

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.address = f"http://127.0.0.1:{self._server.server_port}/private/v1"
        threading.Thread(target=self._server.serve_forever, daemon=True).start()

    def stop(self) -> None:
        self._server.shutdown()
        self._server.server_close()

    def words(self, request: int = -1) -> str:
        """Everything that a request told the model."""
        return json.dumps(self.requests[request]["messages"], ensure_ascii=False)


@pytest.fixture
def server() -> Iterator[FakeServer]:
    fake = FakeServer()
    yield fake
    fake.stop()


@pytest.fixture
def model(server: FakeServer) -> Iterator[Model]:
    with Model(Settings(model="fake", base_url=server.address, api_key="secret-key"), retries=0) as model:
        yield model
