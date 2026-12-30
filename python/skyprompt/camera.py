"""Photographs shapes on the real page, so that everyone judges exactly what visitors see.

Needs the built page (cd web && npm run build) and Google Chrome.
"""

import functools
import http.server
import math
import threading
from types import TracebackType
from typing import Any, Self

from playwright.sync_api import Browser, Page, Playwright, sync_playwright

from skyprompt.settings import ROOT
from skyprompt.shape import Shape

SITE = ROOT / "web" / "out"
# Without a window, Chrome only uses the graphics card if it is told to.
CHROME = ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"]


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        pass


class Camera:
    def __init__(self, size: tuple[int, int] = (768, 768), scale: float = 1) -> None:
        if not (SITE / "index.html").exists():
            raise FileNotFoundError("The page isn't built yet. Run: cd web && npm run build")
        self._size, self._scale = size, scale

    def __enter__(self) -> Self:
        handler = functools.partial(_Quiet, directory=str(SITE))
        self._server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        threading.Thread(target=self._server.serve_forever, daemon=True).start()
        self._playwright: Playwright = sync_playwright().start()
        self._browser: Browser = self._playwright.chromium.launch(channel="chrome", args=CHROME)
        width, height = self._size
        self.page: Page = self._browser.new_page(
            viewport={"width": width, "height": height}, device_scale_factor=self._scale
        )
        self.page.goto(f"http://127.0.0.1:{self._server.server_port}/studio/")
        self.page.wait_for_selector("body[data-studio=ready]", timeout=60_000)
        return self

    def __exit__(
        self, kind: type[BaseException] | None, error: BaseException | None, trace: TracebackType | None
    ) -> None:
        self._browser.close()
        self._playwright.stop()
        self._server.shutdown()

    def photo(self, shape: Shape | str, *, plain: bool = False, turn: float = 0, moment: float = 0) -> bytes:
        """A PNG of a shape, or of a recipe if it is text. plain shows only the drones, turn walks around it
        by some degrees and moment is how many seconds its movement has been running."""
        options = {"plain": plain, "turn": math.radians(turn), "moment": moment}
        problem = self.page.evaluate(
            "([shape, options]) => photograph(shape, options).catch((error) => error.message)",
            [shape if isinstance(shape, str) else shape.to_json(), options],
        )
        if problem:
            raise ValueError(problem)
        return self.page.screenshot()

    def read(self, answer: str) -> tuple[str, str]:
        """The idea and the recipe in an answer of the small model, without what it made up. Raises a
        ValueError if too little is left."""
        attempt = "text => { try { return [read(text), ''] } catch (error) { return [null, error.message] } }"
        made, problem = self.page.evaluate(attempt, answer)
        if problem:
            raise ValueError(problem)
        return made["idea"], made["recipe"]

    def print_page(self, content: str, suffix: str) -> bytes:
        """A picture of a whole HTML page, e.g. with several photos on it."""
        page = self._browser.new_page(viewport={"width": 200, "height": 200})
        page.set_content(content)
        size = page.evaluate("[document.body.scrollWidth, document.body.scrollHeight]")
        page.set_viewport_size({"width": size[0], "height": size[1]})
        picture = (
            page.screenshot(type="png") if suffix == ".png" else page.screenshot(type="jpeg", quality=86)
        )
        page.close()
        return picture
