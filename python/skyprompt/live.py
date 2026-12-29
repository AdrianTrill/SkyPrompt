"""Live mode: a model of your own designs whatever you type, on the spot.

    uv run python -m skyprompt.live               the small model that was trained on this Mac
    uv run python -m skyprompt.live --model env   any other language model, from .env

Needs the built page (cd web && npm run build). Only this computer can reach the server. The page never learns
where a model from .env is, and the public website has no server at all.
"""

import argparse
import asyncio
import json
import threading
import traceback
from collections.abc import AsyncGenerator, Awaitable, Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import uvicorn
from fastapi import FastAPI, Request, Response
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from skyprompt.camera import SITE, Camera
from skyprompt.designer import DesignError, RefusedError
from skyprompt.model import Model, ModelError, StoppedError
from skyprompt.reviewer import versions
from skyprompt.settings import SettingsError, load_settings

# What a designer yields goes to the page as it is. Its second argument says when to stop.
Designer = Callable[[str, Callable[[], bool]], Iterator[dict[str, Any]]]


class Wish(BaseModel):
    prompt: str = Field(min_length=1, max_length=200)


class Workshop:
    """Designs one prompt at a time, in a thread of its own, because Playwright's browser only works in
    the thread that opened it. A design stops when nobody is waiting for it any more."""

    def __init__(self, designer: Designer) -> None:
        self._designer = designer
        self._thread = ThreadPoolExecutor(1)

    def _work(self, prompt: str, stopped: threading.Event) -> Iterator[dict[str, Any]]:
        if stopped.is_set():
            return
        try:
            for made in self._designer(prompt, stopped.is_set):
                yield made
                if stopped.is_set():
                    return
        except StoppedError:
            return
        except RefusedError as error:
            yield {"refused": error.reason}
        except (DesignError, ModelError) as error:
            yield {"problem": str(error)}
        except Exception:
            traceback.print_exc()
            yield {"problem": "Something went wrong while designing."}

    async def design(self, prompt: str) -> AsyncGenerator[str]:
        loop, ready = asyncio.get_running_loop(), asyncio.Queue[dict[str, Any] | None]()
        stopped = threading.Event()

        def work() -> None:
            for message in self._work(prompt, stopped):
                loop.call_soon_threadsafe(ready.put_nowait, message)
            loop.call_soon_threadsafe(ready.put_nowait, None)

        self._thread.submit(work)
        try:
            while (message := await ready.get()) is not None:
                yield json.dumps(message) + "\n"
        finally:
            stopped.set()


def create_app(designer: Designer) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    workshop = Workshop(designer)

    @app.middleware("http")
    async def only_this_page(request: Request, answer: Callable[[Request], Awaitable[Response]]) -> Response:
        # Another website, open in the same browser, must not be able to use the model.
        origin = request.headers.get("origin")
        if origin and origin != f"http://{request.headers.get('host')}":
            return JSONResponse({"problem": "Only this page may ask."}, status_code=403)
        return await answer(request)

    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.get("/")
    @app.get("/{name}/")
    def page(name: str = "") -> Response:
        file = SITE / name / "index.html"
        if not file.resolve().is_relative_to(SITE.resolve()) or not file.exists():
            return Response(status_code=404)
        html = file.read_text(encoding="utf-8").replace("<html", "<html data-live", 1)
        return HTMLResponse(html, headers={"Cache-Control": "no-store"})

    @app.post("/design")
    def design(wish: Wish) -> StreamingResponse:
        return StreamingResponse(workshop.design(wish.prompt), media_type="application/x-ndjson")

    app.mount("/", StaticFiles(directory=SITE))
    return app


def language_model(rounds: int | None) -> Designer:
    """Any language model with an OpenAI-compatible API, from .env. It writes every part of a shape itself."""
    model = Model(load_settings())
    cameras: list[Camera] = []

    def design(prompt: str, stopped: Callable[[], bool]) -> Iterator[dict[str, Any]]:
        if rounds != 0 and not cameras and model.sees():
            cameras.append(Camera().__enter__())
        for version in versions(model, prompt, cameras[0] if cameras else None, rounds, stopped=stopped):
            yield {"shape": version.shape.to_json()}

    return design


def own_model() -> Designer:
    """The small trained model and its eyes, both on this Mac."""
    from skyprompt.apprentice import Apprentice, tries
    from skyprompt.eyes import SMALL, Eyes

    apprentice, eyes = Apprentice(), Eyes(SMALL)
    cameras: list[Camera] = []

    def design(prompt: str, stopped: Callable[[], bool]) -> Iterator[dict[str, Any]]:
        if not cameras:
            cameras.append(Camera().__enter__())
        nothing = True
        for made in tries(apprentice, cameras[0], eyes, prompt, stopped=stopped):
            nothing = False
            yield {"recipe": made.recipe, "note": "designed by your own model"}
        if nothing and not stopped():
            yield {"problem": "The small model found no recipe for that. Try other words."}

    return design


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("--port", type=int, default=8010)
    options.add_argument("--model", choices=["own", "env"], default="own")
    options.add_argument("--rounds", type=int, help="how often a model from .env may improve a shape")
    chosen = options.parse_args()
    if not (SITE / "index.html").exists():
        raise SystemExit("The page isn't built yet. Run: cd web && npm run build")
    try:
        designer = own_model() if chosen.model == "own" else language_model(chosen.rounds)
    except (SettingsError, ModelError, FileNotFoundError) as error:
        raise SystemExit(str(error)) from None
    print(f"Open http://127.0.0.1:{chosen.port} (Ctrl+C stops it)", flush=True)
    uvicorn.run(create_app(designer), host="127.0.0.1", port=chosen.port, log_level="warning")


if __name__ == "__main__":
    main()
