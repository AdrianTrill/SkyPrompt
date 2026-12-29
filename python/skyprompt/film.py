"""Films the real page, one picture after the other, so that the film is smooth on any computer.

    uv run python -m skyprompt.film docs/show.webp "a dragon" "a cat with a crown on a skateboard" '"hello"'

Somebody seems to type every prompt, and the drones form it. Needs the built page, and ffmpeg for .mp4.
"""

import argparse
import subprocess
import tempfile
from pathlib import Path

from skyprompt.camera import Camera

# The text box as on the real page, without the buttons. The film types into it.
TEXT_BOX = """
<div class="show" data-ready><main>
  <form class="prompt"><input type="text" readonly placeholder="Type anything"></form>
  <p class="facts"><span>2,000 drones</span></p>
</main></div>
"""
TYPED = "text => { document.querySelector('.prompt input').value = text }"


def film(pages: Path, prompts: list[str], size: tuple[int, int], rate: int, speed: float, rest: float) -> int:
    """Writes numbered pictures, and returns how many."""
    count = 0
    with Camera(size) as camera:
        page = camera.page
        page.evaluate("html => document.body.insertAdjacentHTML('beforeend', html)", TEXT_BOX)

        def shoot(seconds: float, until_there: bool = False) -> None:
            nonlocal count
            for _ in range(round(seconds * rate)):
                flying = page.evaluate("([seconds, speed]) => step(seconds, speed)", [1 / rate, speed])
                page.screenshot(path=pages / f"{count:05}.jpg", type="jpeg", quality=92)
                count += 1
                if until_there and not flying:
                    return

        for prompt in prompts:
            for k in range(len(prompt) + 1):
                page.evaluate(TYPED, prompt[:k])
                shoot(1 / rate)
            shoot(0.25)
            page.evaluate("prompt => takeOff(prompt)", prompt)
            shoot(30, until_there=True)
            shoot(rest)
            page.evaluate(TYPED, "")
    return count


def write_webp(pages: Path, path: Path, rate: int, quality: int) -> None:
    """A moving picture that GitHub shows in a README. Pillow comes with the judge: uv sync --group judge"""
    from PIL import Image

    first, *others = [Image.open(page) for page in sorted(pages.glob("*.jpg"))]
    first.save(
        path, save_all=True, append_images=others, duration=1000 // rate, loop=0, quality=quality, method=4
    )


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("film", type=Path, help="a .webp or .mp4 file")
    options.add_argument("prompts", nargs="+")
    options.add_argument("--size", default="960x600")
    options.add_argument("--rate", type=int, default=15, help="pictures per second")
    options.add_argument("--speed", type=float, default=7, help="times real speed")
    options.add_argument("--rest", type=float, default=1.6, help="seconds that a shape stays")
    options.add_argument("--quality", type=int, default=62)
    chosen = options.parse_args()
    width, height = map(int, chosen.size.split("x"))
    with tempfile.TemporaryDirectory() as folder:
        count = film(Path(folder), chosen.prompts, (width, height), chosen.rate, chosen.speed, chosen.rest)
        if chosen.film.suffix == ".webp":
            write_webp(Path(folder), chosen.film, chosen.rate, chosen.quality)
        else:
            pictures = ["-framerate", str(chosen.rate), "-i", f"{folder}/%05d.jpg"]
            codec = ["-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *pictures, *codec, chosen.film], check=True)
    seconds, megabytes = count / chosen.rate, chosen.film.stat().st_size / 1e6
    print(f"{chosen.film}: {seconds:.0f} seconds, {megabytes:.1f} MB")


if __name__ == "__main__":
    main()
