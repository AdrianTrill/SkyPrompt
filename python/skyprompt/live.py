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


class Wish(BaseModel):
    prompt: str = Field(min_length=1, max_length=200)
    # The prompt with the recipes of the closest shapes, for the small model.
    question: str = Field(default="", max_length=8000)


# What a designer yields goes to the page as it is. Its second argument says when to stop.
Designer = Callable[[Wish, Callable[[], bool]], Iterator[dict[str, Any]]]


class Workshop:
    """Designs one wish at a time, in a thread of its own, because both Playwright's browser and the models of
    MLX only work in the thread that opened them. A design stops when nobody is waiting for it any more."""

    def __init__(self, designer: Designer, prepare: Callable[[], None] = lambda: None) -> None:
        self._designer = designer
        self._thread = ThreadPoolExecutor(1)
        self._thread.submit(prepare)

    def _work(self, wish: Wish, stopped: threading.Event) -> Iterator[dict[str, Any]]:
        if stopped.is_set():
            return
        try:
            for made in self._designer(wish, stopped.is_set):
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

    async def design(self, wish: Wish) -> AsyncGenerator[str]:
        loop, ready = asyncio.get_running_loop(), asyncio.Queue[dict[str, Any] | None]()
        stopped = threading.Event()

        def work() -> None:
            for message in self._work(wish, stopped):
                loop.call_soon_threadsafe(ready.put_nowait, message)
            loop.call_soon_threadsafe(ready.put_nowait, None)

        self._thread.submit(work)
        try:
            while (message := await ready.get()) is not None:
                yield json.dumps(message) + "\n"
        finally:
            stopped.set()


def create_app(designer: Designer, model: str = "own", prepare: Callable[[], None] = lambda: None) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    workshop = Workshop(designer, prepare)

    @app.middleware("http")
    async def only_this_page(request: Request, answer: Callable[[Request], Awaitable[Response]]) -> Response:
        # Another website, open in the same browser, must not be able to use the model.
        origin = request.headers.get("origin")
        if origin and origin != f"http://{request.headers.get('host')}":
            return JSONResponse({"problem": "Only this page may ask."}, status_code=403)
        return await answer(request)

    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    # Next.js asks with HEAD if a page exists before somebody clicks on its link.
    @app.api_route("/", methods=["GET", "HEAD"])
    @app.api_route("/{name}/", methods=["GET", "HEAD"])
    def page(name: str = "") -> Response:
        file = SITE / name / "index.html"
        if not file.resolve().is_relative_to(SITE.resolve()) or not file.exists():
            return Response(status_code=404)
        html = file.read_text(encoding="utf-8").replace("<html", f'<html data-live="{model}"', 1)
        return HTMLResponse(html, headers={"Cache-Control": "no-store"})

    @app.post("/design")
    def design(wish: Wish) -> StreamingResponse:
        return StreamingResponse(workshop.design(wish), media_type="application/x-ndjson")

    app.mount("/", StaticFiles(directory=SITE))
    return app


def language_model(rounds: int | None) -> Designer:
    """Any language model with an OpenAI-compatible API, from .env. It writes every part of a shape itself."""
    model = Model(load_settings())
    cameras: list[Camera] = []

    def design(wish: Wish, stopped: Callable[[], bool]) -> Iterator[dict[str, Any]]:
        if rounds != 0 and not cameras and model.sees():
            cameras.append(Camera().__enter__())
        for version in versions(model, wish.prompt, cameras[0] if cameras else None, rounds, stopped=stopped):
            yield {"shape": version.shape.to_json()}

    return design


def own_model() -> tuple[Designer, Callable[[], None]]:
    """The small trained model and its eyes, both on this Mac. The second function loads them in advance."""
    from skyprompt.apprentice import Apprentice, check_trained, tries
    from skyprompt.eyes import SMALL, Eyes

    check_trained()
    tools: list[tuple[Apprentice, Eyes, Camera]] = []

    def prepare() -> None:
        if not tools:
            tools.append((Apprentice(), Eyes(SMALL), Camera().__enter__()))

    def design(wish: Wish, stopped: Callable[[], bool]) -> Iterator[dict[str, Any]]:
        prepare()
        apprentice, eyes, camera = tools[0]
        nothing = True
        for made in tries(apprentice, camera, eyes, wish.prompt, wish.question, stopped=stopped):
            nothing = False
            yield {"recipe": made.recipe, "note": "designed by your own model"}
        if nothing and not stopped():
            yield {"problem": "The small model found no recipe for that. Try other words."}

    return design, prepare


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("--port", type=int, default=8010)
    options.add_argument("--model", choices=["own", "env"], default="own")
    options.add_argument("--rounds", type=int, help="how often a model from .env may improve a shape")
    chosen = options.parse_args()
    if not (SITE / "index.html").exists():
        raise SystemExit("The page isn't built yet. Run: cd web && npm run build")
    try:
        if chosen.model == "own":
            designer, prepare = own_model()
        else:
            designer, prepare = language_model(chosen.rounds), lambda: None
    except (SettingsError, ModelError, FileNotFoundError) as error:
        raise SystemExit(str(error)) from None
    print(f"Open http://127.0.0.1:{chosen.port} (Ctrl+C stops it)", flush=True)
    app = create_app(designer, chosen.model, prepare)
    uvicorn.run(app, host="127.0.0.1", port=chosen.port, log_level="warning")


if __name__ == "__main__":
    main()
