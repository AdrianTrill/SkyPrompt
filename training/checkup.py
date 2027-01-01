"""How well a small model draws wishes that it has never seen, in two minutes: it answers the wishes in
work/training/valid.jsonl, which make_data.ts keeps out of the lessons. The answers are drawn, and CLIP says
how well every picture fits its wish. Everything ends up in work/checks.

    PYTHONPATH=python uv run --group train python training/checkup.py work/training/adapter work/older-model

"alike" is how well pictures and wishes fit on average. "found" is how often CLIP picks the right wish out of
all of them, only from the picture. The first line is what the handwritten answers get.
"""

import json
import sys
from pathlib import Path

import numpy as np
from practice import Drawer
from skyprompt.apprentice import Apprentice
from skyprompt.clip import Clip
from skyprompt.settings import ROOT

TOGETHER = 40


def main() -> None:
    folder = ROOT / "work" / "checks"
    folder.mkdir(parents=True, exist_ok=True)
    lines = (ROOT / "work" / "training" / "valid.jsonl").read_text().splitlines()
    pairs = {
        answer["content"]: ask["content"] for ask, answer in (json.loads(line)["messages"] for line in lines)
    }
    asked = [{"wish": ask.split("\n")[0], "question": ask, "answer": answer} for answer, ask in pairs.items()]
    clip, drawer = Clip(), Drawer(folder / "pictures.raw")
    wishes = clip.texts([one["wish"] for one in asked])

    def report(name: str, answers: list[str]) -> None:
        drawn, pictures = drawer.draw(answers)
        looks = clip.pictures(pictures)
        right = [i for i, made in enumerate(drawn) if made]
        fits = looks @ wishes.T
        own = fits[np.arange(len(right)), right]
        place = (fits > own[:, None]).sum(1)
        of = len(asked)
        print(
            f"{name}: alike {own.sum() / of:.4f}, found {(place == 0).sum() / of:.0%}, among the best five "
            f"{(place < 5).sum() / of:.0%}, {of - len(right)} can't be drawn",
            flush=True,
        )
        rows = [
            {"wish": asked[i]["wish"], "answer": answers[i], "alike": float(a), "place": int(p)}
            for i, a, p in zip(right, own, place, strict=True)
        ]
        (folder / f"{name.strip('/').replace('/', '-')}.json").write_text(json.dumps(rows, indent=1))

    report("handwritten", [one["answer"] for one in asked])
    for name in sys.argv[1:]:
        apprentice = Apprentice(Path(name))
        answers = [
            text
            for at in range(0, len(asked), TOGETHER)
            for text in apprentice.write([one["question"] for one in asked[at : at + TOGETHER]])
        ]
        report(name, answers)


if __name__ == "__main__":
    main()
