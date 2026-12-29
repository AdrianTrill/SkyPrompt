"""Talks to the language model through any OpenAI-compatible API.

Keeps the load low: one request at a time per client, and long waits between retries.
"""

import base64
import logging
import re
import struct
import threading
import time
import zlib
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Self
from urllib.parse import urlsplit

import openai
from openai.types.chat import ChatCompletionMessageParam

from skyprompt.settings import Settings

Message = dict[str, Any]
ATTEMPTS = 3

# At their more talkative levels, these print the address of every request.
for name in ("openai", "httpx", "httpx2", "httpcore", "httpcore2"):
    logging.getLogger(name).setLevel(logging.WARNING)


class ModelError(Exception):
    """A problem with the model or its server, in words that never contain the address or the key."""

    def __init__(self, message: str, temporary: bool = False) -> None:
        super().__init__(message)
        self.temporary = temporary  # it may work again in a moment


class StoppedError(Exception):
    """Nobody is waiting for the answer any more."""


@dataclass(frozen=True)
class Answer:
    text: str
    input_tokens: int
    output_tokens: int
    seconds: float
    complete: bool  # false if the answer was cut off at the token limit


def picture(png: bytes) -> dict[str, Any]:
    return {
        "type": "image_url",
        "image_url": {"url": "data:image/png;base64," + base64.b64encode(png).decode()},
    }


def _red_square() -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    rows = (b"\0" + b"\xe6\x14\x1e" * 64) * 64
    header = struct.pack(">IIBBBBB", 64, 64, 8, 2, 0, 0, 0)
    body = chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
    return b"\x89PNG\r\n\x1a\n" + body


class Model:
    def __init__(self, settings: Settings, retries: int = 3) -> None:
        self.settings = settings
        try:
            self._client = openai.OpenAI(
                base_url=settings.base_url,
                api_key=settings.api_key or "none",
                timeout=180,
                max_retries=retries,
            )
        except Exception:  # its text shows the address
            raise ModelError("LLM_BASE_URL in .env is not a valid address.") from None
        self._one_at_a_time = threading.Lock()
        self._sees: bool | None = None

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *_: object) -> None:
        self._client.close()

    def _clean(self, text: str) -> str:
        parts = urlsplit(self.settings.base_url)
        secrets = [self.settings.base_url, parts.netloc, parts.hostname, self.settings.api_key]
        for secret in (*secrets, *self.settings.private_words):
            if secret:
                text = re.sub(re.escape(secret), "<private>", text, flags=re.IGNORECASE)
        return re.sub(r"https?://\S+", "<address>", text)[:400]

    def _problem(self, error: Exception) -> ModelError:
        match error:
            case openai.APITimeoutError():
                return ModelError("The model took too long to answer.", temporary=True)
            case openai.APIConnectionError():
                return ModelError(
                    "The model's server can't be reached. Is the VPN connected?", temporary=True
                )
            case openai.AuthenticationError() | openai.PermissionDeniedError():
                return ModelError("The model's server refused the key (LLM_API_KEY).")
            case openai.RateLimitError():
                return ModelError("The model's server is busy. Please try again later.", temporary=True)
            case openai.APIStatusError() if error.status_code < 500:
                return ModelError(self._clean(str(error)))
        return ModelError("The model's server has a problem right now. Please try again.", temporary=True)

    def _options(self, thinking: bool) -> dict[str, Any]:
        if "openrouter.ai" in self.settings.base_url:
            return {"reasoning": {"enabled": thinking}}
        return {"chat_template_kwargs": {"thinking": thinking, "enable_thinking": thinking}}

    def ask(
        self,
        messages: list[Message],
        *,
        schema: dict[str, Any] | None = None,
        thinking: bool = False,
        max_tokens: int = 0,  # 0 picks a limit that a shape never needs
        temperature: float = 0.6,
        seed: int | None = None,
        stopped: Callable[[], bool] = lambda: False,
    ) -> Answer:
        """Waits for the whole answer, but hangs up as soon as `stopped` says so. Then the server can
        stop working on it too."""
        extra: dict[str, Any] = {}
        if schema:
            wrapped = {"name": "answer", "schema": schema, "strict": True}
            extra["response_format"] = {"type": "json_schema", "json_schema": wrapped}
        typed: list[ChatCompletionMessageParam] = messages  # type: ignore[assignment]
        with self._one_at_a_time:
            begin = time.perf_counter()
            for attempt in range(ATTEMPTS):
                text, finish_reason, usage, answering = "", None, None, False
                if seed is not None:
                    extra["seed"] = seed + 1000 * attempt
                try:
                    with self._client.chat.completions.create(
                        model=self.settings.model,
                        messages=typed,
                        max_tokens=max_tokens or (24_000 if thinking else 8_000),
                        temperature=temperature,
                        extra_body=self._options(thinking),
                        stream=True,
                        stream_options={"include_usage": True},
                        **extra,
                    ) as reply:
                        for piece in reply:
                            if stopped():
                                raise StoppedError
                            answering = True
                            usage = piece.usage or usage
                            if piece.choices:
                                text += piece.choices[0].delta.content or ""
                                finish_reason = piece.choices[0].finish_reason or finish_reason
                    if finish_reason is None:
                        raise ConnectionError("the server hung up")
                    break
                except StoppedError:
                    raise
                except Exception as error:  # whatever it is, its original text could show the address
                    # Some servers give up in the middle of an answer that doesn't fit the format.
                    # With another seed the model answers differently.
                    if not answering or attempt + 1 == ATTEMPTS:
                        raise self._problem(error) from None
            seconds = time.perf_counter() - begin
        return Answer(
            text=text,
            input_tokens=usage.prompt_tokens if usage else 0,
            output_tokens=usage.completion_tokens if usage else 0,
            seconds=seconds,
            complete=finish_reason != "length",
        )

    def sees(self) -> bool:
        """Whether the model can read images. Asks it once about a red square."""
        if self._sees is None:
            question = {"type": "text", "text": "Which color is this square? Answer with one word."}
            message = {"role": "user", "content": [question, picture(_red_square())]}
            try:
                answer = self.ask([message], max_tokens=50, temperature=0).text
                self._sees = re.search(r"\bred\b", answer, re.IGNORECASE) is not None
            except ModelError as error:
                if error.temporary:
                    raise
                self._sees = False
        return self._sees
