"""What visitors get: types every wish of a list on the real page, with the small model in the browser, and
keeps what the drones show first, and what they show after the model has looked at it.

    PYTHONPATH=python uv run --group judge python eval/page.py wild work/wild-page
    PYTHONPATH=python uv run --group judge python eval/page.py new work/new-page --unseen

With --unseen everything that contains one of the wishes is taken out of the library first. Needs the built
page and the model in work/browser/model. It can be stopped and continued at any time.
"""

import argparse
import base64
import json
import re
import socket
import threading
import time
import zlib
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import choices
import uvicorn
from playwright.sync_api import Page, Route, sync_playwright
from skyprompt import live
from skyprompt.settings import ROOT

MEANING = 384  # numbers per name in names.bin
GPU = ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"]


def recipe_in(link: str) -> str:
    packed = link.removeprefix("show=").replace("-", "+").replace("_", "/")
    show = json.loads(zlib.decompress(base64.b64decode(packed + "=" * (-len(packed) % 4)), -15))
    return str(show["r"])


def without(page: Page, wishes: list[str]) -> None:
    """Serves the library without everything that one of these wishes names."""
    folder = ROOT / "web" / "out" / "library"
    rows = json.loads((folder / "shapes.json").read_text())
    names = (folder / "names.bin").read_bytes()
    plain = [set(re.findall(r"[a-z0-9]+", re.sub(r"^(an?|the) ", "", wish.lower()))) for wish in wishes]
    kept, meanings, at = [], [], 0
    for row in rows:
        words = set(re.findall(r"[a-z0-9]+", " ".join(row[0]).lower()))
        size = MEANING * len(row[0])
        if not any(wish <= words or {f"{w}s" for w in wish} <= words for wish in plain):
            kept.append(row)
            meanings.append(names[at : at + size])
        at += size
    print(f"{len(rows) - len(kept)} of {len(rows)} shapes are taken out")
    shapes, left = json.dumps(kept), b"".join(meanings)

    def shapes_reply(route: Route) -> None:
        route.fulfill(body=shapes, content_type="application/json")

    def names_reply(route: Route) -> None:
        route.fulfill(body=left, content_type="application/octet-stream")

    page.route("**/library/shapes.json", shapes_reply)
    page.route("**/library/names.bin", names_reply)


def ask(page: Page, wish: str) -> list[dict[str, Any]]:
    link = "document.querySelector('nav [data-link]').dataset.link"
    before = page.evaluate(link)
    box = page.locator(".prompt > input[type=text]")
    box.click()
    box.fill(wish)
    start = time.perf_counter()
    box.press("Enter")
    # Either the drones leave for something new, or the page gives up. While it still thinks, it may say that
    # the drones don't fit into a shape, and then it tries another one.
    said = "/no idea|never seen|no safe way|do not fit/.test(document.querySelector('.message').innerText)"
    lost = f"(!document.querySelector('.show').dataset.thinking && {said})"
    page.wait_for_function(f"(before) => ({link} && {link} !== before) || {lost}", arg=before)
    first = page.evaluate(link)
    seconds = [time.perf_counter() - start]
    if first == before:
        return []
    page.wait_for_function("!document.querySelector('.show').dataset.thinking")
    page.wait_for_timeout(700)
    looked = page.locator(".looking").count() > 0
    page.wait_for_function("!document.querySelector('.looking')")
    page.wait_for_timeout(700)
    last = page.evaluate(link)
    seconds.append(time.perf_counter() - start)
    links = [first] if last == first else [first, last]
    return [
        {"recipe": recipe_in(shown), "seconds": round(took, 1), "looked": looked}
        for shown, took in zip(links, seconds, strict=False)
    ]


@contextmanager
def open_page(model: Path, unseen: list[str] | None = None) -> Iterator[Page]:
    """The real page in Chrome, once the small model and its eyes are ready."""
    app = live.create_app(model=model)
    # A port of its own, so that a second test never talks to the server of the first one, and its model.
    door = socket.create_server(("127.0.0.1", 0))
    server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
    threading.Thread(target=server.run, kwargs={"sockets": [door]}, daemon=True).start()
    with sync_playwright() as play:
        browser = play.chromium.launch(channel="chrome", args=GPU)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.set_default_timeout(180_000)
        if unseen:
            without(page, unseen)
        page.goto(f"http://127.0.0.1:{door.getsockname()[1]}/")
        page.evaluate("localStorage.setItem('skyprompt:ai', 'yes')")
        page.reload()
        page.wait_for_selector(".facts [title*='looks at the result']")
        page.locator(".prompt > input[type=text]").click()  # loads the text model for the hints
        page.wait_for_timeout(15_000)
        served = "fetch('/model/resolve/main/ndarray-cache.json').then((reply) => reply.json())"
        size = page.evaluate(f"{served}.then((made) => made.metadata.ParamBytes)")
        print(f"the model in the browser has {size / 1e6:.0f} MB", flush=True)
        yield page
        browser.close()
    server.should_exit = True


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("prompts", choices=["dev", "final", "new", "unseen", "wild"])
    options.add_argument("folder", type=Path)
    options.add_argument("--unseen", action="store_true")
    options.add_argument("--model", type=Path, default=live.OWN, help="made by training/to_browser.py")
    chosen = options.parse_args()
    chosen.folder.mkdir(parents=True, exist_ok=True)
    prompts = choices.load(chosen.prompts)
    with open_page(chosen.model, [prompt["text"] for prompt in prompts] if chosen.unseen else None) as page:
        for prompt in prompts:
            path = chosen.folder / f"{prompt['id']}.json"
            if path.exists():
                continue
            versions = ask(page, prompt["text"])
            path.write_text(
                json.dumps({"id": prompt["id"], "prompt": prompt["text"], "versions": versions}, indent=1)
            )
            if not versions:
                print(f"{prompt['text']}: no idea", flush=True)
                continue
            better = " and had a better idea" if len(versions) > 1 else ""
            what = f"looked{better}" if versions[0]["looked"] else "no second look"
            print(f"{prompt['text']}: after {versions[0]['seconds']} s, {what}", flush=True)


if __name__ == "__main__":
    main()
