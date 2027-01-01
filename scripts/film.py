"""Films the real page for the README: docs/skyprompt.mp4, about 35 seconds with sound, and docs/show.webp
with the best moments.

    cd web && npm run build && cd ..
    PYTHONPATH=python uv run python scripts/film.py

The page gets a clock of its own that only moves on after every picture, always by the same time. So the film
is smooth everywhere. It plays everything 1.5 times faster than the page.
Needs Google Chrome and ffmpeg.
"""

import argparse
import functools
import http.server
import subprocess
import threading
import wave
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import Page, sync_playwright
from skyprompt.settings import ROOT

GPU = ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"]
RATE = 44_100  # samples per second
PACE = 1.5  # times faster than the page
# Colors as in every other video, and nothing that the video chip of a phone could stutter at.
COLORS = (
    "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p,"
    "setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709"
)
PLAYABLE = ["-vf", COLORS, "-profile:v", "high", "-level:v", "4.2", "-refs", "4", "-g", "120"]

# The page draws exactly once for every picture of the film. Playwright's clock would let it draw every 16 ms,
# so some steps would be longer than others, and the film would stutter.
CLOCK = """
const waiting = new Map();
let calls = 0;
window.requestAnimationFrame = (call) => (waiting.set(++calls, call), calls);
window.cancelAnimationFrame = (id) => waiting.delete(id);
window.drawPicture = () => {
  const due = [...waiting.values()];
  waiting.clear();
  for (const call of due) call(performance.now());
};
"""
# Chance always decides in the same way, and there is a mouse pointer to look at.
SETUP = """
let seed = 5;
Math.random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
addEventListener('DOMContentLoaded', () => {
  const add = (html) => {
    const element = document.createElement('div');
    element.innerHTML = html;
    document.body.append(element.firstElementChild);
  };
  add(`<svg id="film-mouse" viewBox="0 0 24 24" style="position:fixed;z-index:9;left:0;top:0;width:26px;
    opacity:0;pointer-events:none;filter:drop-shadow(0 1px 3px #000)">
    <path d="M5 3l14 8-6 1.6L9.6 19z" fill="#fff" stroke="#111" stroke-linejoin="round"/></svg>`);
  add(`<div id="film-title" style="position:fixed;z-index:8;inset:0;display:grid;place-content:center;
    justify-items:center;gap:10px;text-align:center;opacity:0;pointer-events:none;
    text-shadow:0 2px 30px #000,0 0 12px #000"><b style="font:650 54px/1.15 system-ui;letter-spacing:-.02em">
    </b><span style="font:400 23px system-ui;opacity:.8"></span></div>`);
});
"""
TITLE = """([big, small, seen]) => {
  const title = document.getElementById('film-title');
  title.style.background = `radial-gradient(closest-side, rgb(1 3 11 / ${0.62 * seen}), transparent)`;
  title.style.opacity = seen;
  title.children[0].textContent = big;
  title.children[1].textContent = small;
}"""
POINT = """([x, y]) => {
  const mouse = document.getElementById('film-mouse');
  mouse.style.opacity = 1;
  mouse.style.transform = `translate(${x - 5}px, ${y - 3}px)`;
}"""
# Fades and slides belong to the browser's own clock, so they are moved on by hand.
STEP = """(ms) => {
  for (const fade of document.getAnimations()) {
    if (fade.playState === 'finished') continue;
    fade.pause();
    fade.currentTime = (fade.currentTime ?? 0) + ms;
    if (fade.currentTime >= fade.effect.getComputedTiming().endTime) fade.finish();
  }
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


class Film:
    def __init__(self, page: Page, path: Path, fps: int) -> None:
        self.page, self.fps, self.frames = page, fps, 0
        self.arrivals: list[float] = []  # when a shape is finished, in seconds
        self.best: list[tuple[float, float]] = []  # from when to when the best moments are, in seconds
        self._flying = True
        self._mouse = (0.0, 0.0)
        source = ["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(fps), "-i", "-"]
        encode = ["-c:v", "libx264", "-crf", "26", "-preset", "slow", *PLAYABLE]
        self._ffmpeg = subprocess.Popen(
            ["ffmpeg", "-y", "-loglevel", "error", *source, *encode, str(path)], stdin=subprocess.PIPE
        )

    @property
    def seconds(self) -> float:
        return self.frames / self.fps

    @contextmanager
    def highlight(self) -> Iterator[None]:
        """Whatever is filmed meanwhile is also shown in the README."""
        start = self.seconds
        yield
        self.best.append((start, self.seconds))

    def frame(self) -> None:
        step = 1000 * PACE / self.fps
        self.page.clock.run_for(round(step))
        self.page.evaluate("drawPicture()")
        self.page.evaluate(STEP, step)
        assert self._ffmpeg.stdin
        self._ffmpeg.stdin.write(self.page.screenshot(type="jpeg", quality=95))
        self.frames += 1

    def wait(self, seconds: float) -> None:
        """Films for some seconds on the page's clock."""
        for _ in range(round(seconds * self.fps / PACE)):
            self.frame()

    def title(self, big: str, small: str, seconds: float, fade: float = 0.5) -> None:
        count = round(seconds * self.fps)
        for i in range(count):
            seen = min(1.0, (i + 1) / (fade * self.fps), (count - i - 1) / (fade * self.fps))
            self.page.evaluate(TITLE, [big, small, seen])
            self.frame()

    def click(self, selector: str, seconds: float = 0.7) -> None:
        box = self.page.locator(selector).first.bounding_box()
        assert box, f"{selector} is not on the page"
        to = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        start = self._mouse if any(self._mouse) else (to[0] - 160, to[1] - 190)
        count = round(seconds * self.fps)
        for i in range(1, count + 1):
            k = (i / count) ** 2 * (3 - 2 * i / count)
            x, y = (a + (b - a) * k for a, b in zip(start, to, strict=True))
            self.page.evaluate(POINT, [x, y])
            self.page.mouse.move(x, y)
            self.frame()
        self.page.mouse.click(*to)
        self._mouse = to

    def drag(self, share: float, seconds: float) -> None:
        """Walks around the shape by dragging the sky to the side, by a share of the page's width."""
        size = self.page.viewport_size
        assert size
        start, y, count = (
            self._mouse[0] or size["width"] / 2,
            size["height"] * 0.42,
            round(seconds * self.fps),
        )
        if not any(self._mouse):
            self.page.mouse.move(start, y)
            self.page.mouse.down()
        for i in range(1, count + 1):
            k = (i / count) ** 2 * (3 - 2 * i / count)
            x = start + share * size["width"] * k
            self.page.evaluate(POINT, [x, y])
            self.page.mouse.move(x, y)
            self.frame()
        self._mouse = (x, y)

    def hide_mouse(self) -> None:
        self.page.evaluate("document.getElementById('film-mouse').style.opacity = 0")
        self._mouse = (0.0, 0.0)

    def type(self, text: str) -> None:
        self.hide_mouse()
        self.page.locator(".prompt > input[type=text]").focus()
        for letter in text:
            self.page.keyboard.type(letter)
            self.wait(0.04)
        self.wait(0.25)
        self.page.keyboard.press("Enter")

    def until_there(self, name: str, longest: float = 14) -> None:
        """Films until the drones have formed what this title says."""
        left, resting = False, 0
        for _ in range(round(longest * self.fps / PACE)):
            self.frame()
            named = name in self.page.inner_text(".caption").lower()
            at_rest = self.page.inner_text(".facts output") == "2.20 m"
            left = left or (named and not at_rest)
            resting = resting + 1 if named and at_rest else 0
            if left and resting > 0.2 * self.fps:
                break
        self.arrivals.append(self.seconds)

    def finish(self) -> None:
        assert self._ffmpeg.stdin
        self._ffmpeg.stdin.close()
        self._ffmpeg.wait()


def story(film: Film) -> None:
    keys = film.page.keyboard
    film.title("Type anything", "and 2,000 drones form it", 2.8)
    film.wait(0.8)
    with film.highlight():
        film.type("a cat with a crown on a skateboard")
        film.until_there("skateboard")
        film.drag(0.3, 1.1)  # walk around it
        film.wait(0.4)
        film.drag(-0.3, 0.9)
    film.page.mouse.up()
    film.type("add a moon above it")
    film.wait(1.6)
    film.click(".tools button:first-child", 0.6)  # ride along
    film.hide_mouse()
    film.wait(2)
    keys.down("ArrowUp")  # and fly a drone of one's own: back out of the show, right through it, and around
    film.wait(0.2)
    keys.up("ArrowUp")
    film.wait(1.8)
    film.arrivals.append(film.seconds)
    with film.highlight():
        keys.down("ArrowUp")
        film.wait(3.4)
        keys.down("ArrowLeft")
        film.wait(1.75)
    keys.up("ArrowLeft")
    film.wait(0.8)
    keys.up("ArrowUp")
    keys.press("Escape")
    film.wait(2.2)
    with film.highlight():
        film.click(".switch", 0.5)  # without the planner
        film.wait(3.4)
    film.click(".switch", 0.1)  # with it, the drones go on to the next shape of the programme
    film.hide_mouse()
    film.until_there("ship")
    film.title("SkyPrompt", "adriantrill.github.io/SkyPrompt", 2.8, 0.5)


def music(path: Path, seconds: float, arrivals: list[float]) -> None:
    """What the page sounds like: propellers, water, and a chord whenever a shape is finished."""
    chance = np.random.default_rng(4)
    t = np.arange(int(seconds * RATE)) / RATE
    noise = np.cumsum(chance.standard_normal(len(t)))
    noise -= np.convolve(noise, np.ones(4000) / 4000, "same")
    out = 0.05 * noise / np.abs(noise).max() * (1 + 0.5 * np.sin(2 * np.pi * 0.13 * t))
    for pitch in (92, 95, 138, 141, 184, 189, 276):
        wobble = 1 + 0.004 * np.sin(2 * np.pi * chance.uniform(0.1, 0.4) * t + chance.uniform(0, 6))
        out += 0.006 * np.sin(2 * np.pi * np.cumsum(pitch * wobble) / RATE)
    for start in [0.4, *arrivals]:
        since = np.clip(t - start, 0, None)
        swell = (1 - np.exp(-since / 0.25)) * np.exp(-since / 2.2) * (t >= start)
        for k, tone in enumerate((110, 220, 277.18, 329.63, 415.3, 493.88)):
            out += 0.05 / (1 + 0.25 * k) * swell * np.sin(2 * np.pi * tone * since)
        for k in range(6):
            late = np.clip(since - 0.3 - 0.15 * k, 0, None)
            bell = float(chance.choice([880, 987.77, 1108.73, 1318.51, 1661.22]))
            out += 0.012 * np.exp(-late / 0.4) * (late > 0) * np.sin(2 * np.pi * bell * late)
    out *= np.minimum(1, np.minimum(t / 0.8, (seconds - t) / 1.5))
    samples = (np.clip(out / max(1, np.abs(out).max()), -1, 1) * 0.8 * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(samples.tobytes())


def animation(
    video: Path, fps: int, best: list[tuple[float, float]], path: Path, size: tuple[int, int] = (800, 450)
) -> None:
    """The best moments without sound, because GitHub shows pictures in a README, but no videos."""
    every = max(1, round(fps / 30))  # pictures. 30 per second are smooth, and load twice as fast as 60
    seen = "+".join(f"between(n,{round(start * fps)},{round(end * fps) - 1})" for start, end in best)
    shrink = f"select='not(mod(n,{every}))*({seen})',scale={size[0]}:{size[1]}:flags=lanczos"
    read = ["ffmpeg", "-loglevel", "error", "-i", str(video), "-vf", shrink, "-fps_mode", "passthrough"]
    write = ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    raw = subprocess.run([*read, *write], check=True, capture_output=True)
    pixels = np.frombuffer(raw.stdout, np.uint8).reshape(-1, size[1], size[0], 3)
    first, *others = (Image.fromarray(frame) for frame in pixels)
    first.save(
        path,
        save_all=True,
        append_images=others,
        duration=round(1000 * every / fps),
        loop=0,
        quality=58,
        method=4,
    )


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("--fps", type=int, default=60)
    options.add_argument("--folder", type=Path, default=ROOT / "docs")
    options.add_argument("--site", type=Path, default=ROOT / "web" / "out")
    chosen = options.parse_args()
    serve = functools.partial(Quiet, directory=str(chosen.site))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), serve)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    silent, sound = (ROOT / "work" / name for name in ("film.mp4", "film.wav"))
    with sync_playwright() as play:
        browser = play.chromium.launch(channel="chrome", args=GPU)
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
        page.clock.install(time="2027-06-01T22:00:00")  # an ordinary day, without a special programme
        page.add_init_script(CLOCK)  # after the clock, which would replace it
        page.add_init_script(SETUP)
        page.goto(f"http://127.0.0.1:{server.server_address[1]}/")
        for _ in range(400):  # until the drones are on their way
            page.clock.run_for(30)
            page.evaluate("drawPicture()")
            if page.locator(".show[data-ready]").count():
                break
        page.clock.pause_at(page.evaluate("Date.now()") + 100)  # it would also run while pictures are taken
        for _ in range(144):  # the drones are on their way already
            page.clock.run_for(25)
            page.evaluate("drawPicture()")
        film = Film(page, silent, chosen.fps)
        story(film)
        film.finish()
        browser.close()
    music(sound, film.seconds, film.arrivals)
    video = chosen.folder / "skyprompt.mp4"
    join = ["-i", str(silent), "-i", str(sound), "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-shortest"]
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *join, "-movflags", "+faststart", video], check=True
    )
    moving = chosen.folder / "show.webp"
    animation(video, chosen.fps, film.best, moving)
    sizes = " and ".join(f"{path.name} {path.stat().st_size / 1e6:.1f} MB" for path in (video, moving))
    print(f"{film.seconds:.0f} seconds: {sizes}")


if __name__ == "__main__":
    main()
