"""How well one can talk to the drones: "he looks sad today", "mine has a blue roof", or something new.

    PYTHONPATH=python uv run --group judge python eval/talk.py work/talk
    PYTHONPATH=python uv run --group judge python eval/talk.py work/talk-more --list talk-more

Types everything from eval/prompts/talk.json on the real page, with the small model in the browser, while the
drones show what it is about. A remark is understood if the new recipe has what was asked for, no longer has
what had to go, and still has everything else. A new wish is understood if nothing of the old shape is left.
Needs the built page and the model in work/browser/model. The answers to the even numbers are only counted,
never shown, so that nobody tunes on them.
"""

import argparse
import base64
import json
import re
import zlib
from pathlib import Path
from typing import Any

from page import ask, open_page
from playwright.sync_api import Page
from skyprompt import live
from skyprompt.settings import ROOT


def show(page: Page, row: dict[str, Any], number: int) -> None:
    """Lets the drones form what the remark is about."""
    text = json.dumps({"n": row["title"], "r": row["recipe"], "number": number}).encode()
    packed = zlib.compress(text, wbits=-15)
    link = "show=" + base64.urlsafe_b64encode(packed).decode().rstrip("=")
    old = page.evaluate("document.querySelector('nav [data-link]').dataset.link")
    page.evaluate("(link) => { location.hash = link; }", link)
    page.wait_for_function(
        """([title, old]) => document.querySelector('.caption strong')?.textContent === title
          && document.querySelector('nav [data-link]').dataset.link !== old""",
        arg=[row["title"], old],
    )
    page.wait_for_timeout(200)


def problems(row: dict[str, Any], recipe: str) -> list[str]:
    def says(pattern: str) -> bool:
        return re.search(pattern, recipe, re.MULTILINE) is not None

    missing = [pattern for pattern in row.get("has", []) + row.get("keeps", []) if not says(pattern)]
    return missing + [f"without {pattern}" for pattern in row.get("not", []) if says(pattern)]


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    options.add_argument("folder", type=Path)
    options.add_argument("--model", type=Path, default=live.OWN, help="made by training/to_browser.py")
    options.add_argument("--only", choices=["odd", "even"], help="half of them")
    options.add_argument("--list", choices=["talk", "talk-more"], default="talk")
    chosen = options.parse_args()
    chosen.folder.mkdir(parents=True, exist_ok=True)
    rows = json.loads((ROOT / "eval" / "prompts" / f"{chosen.list}.json").read_text())["talk"]
    test = chosen.list == "talk"  # the other list was only made to choose between models
    if chosen.only:
        rows = [row for row in rows if int(row["id"][1:]) % 2 == (chosen.only == "odd")]
    good: dict[str, list[bool]] = {}
    with open_page(chosen.model) as page:
        for number, row in enumerate(rows):
            path = chosen.folder / f"{row['id']}.json"
            if not path.exists():
                show(page, row, number)
                versions = ask(page, row["wish"])
                said = page.locator(".caption span").first
                note = said.inner_text() if said.count() else ""
                recipe = versions[-1]["recipe"] if versions else ""
                path.write_text(json.dumps({**row, "note": note, "recipe after": recipe}, indent=1))
            recipe = json.loads(path.read_text())["recipe after"]
            odd = not test or int(row["id"][1:]) % 2 == 1
            missing = problems(row, recipe) if recipe else ["an answer"]
            kind = "new wishes" if row.get("new") else "remarks"
            good.setdefault(f"{kind}, {'for tuning' if odd else 'test'}", []).append(not missing)
            if odd:
                print(f"{'WRONG' if missing else 'right'}: {row['title']}, {row['wish']}", flush=True)
                if missing:
                    print("    " + (recipe or "no answer").replace("\n", "\n    "))
                    print(f"    missing: {', '.join(missing)}")
    for kind, answers in good.items():
        print(f"{kind}: {sum(answers)} of {len(answers)} understood")


if __name__ == "__main__":
    main()
